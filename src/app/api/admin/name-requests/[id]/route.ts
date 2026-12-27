import { NextResponse, after } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import {
  isAdminSession,
  isPrimarySuperAdminEmail,
  isSuperAdminUser,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { NameChangeRequest } from "@/models/NameChangeRequest";
import { User } from "@/models/User";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || !isAdminSession(session)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const actorId = session.user.id;
  const actorEmail = session.user.email || "";

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Request not found." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const action = body.action === "approve" ? "approve" : body.action === "reject" ? "reject" : "";
    const reviewNote = String(body.reviewNote ?? "").trim().slice(0, 250);

    if (!action) {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    await connectDB();
    const reqDoc = await NameChangeRequest.findById(id);
    if (!reqDoc) {
      return NextResponse.json(
        { error: "Request not found." },
        { status: 404 }
      );
    }
    if (reqDoc.status !== "pending") {
      return NextResponse.json(
        { error: "Request has already been reviewed." },
        { status: 409 }
      );
    }

    const [targetUser, actorDb] = await Promise.all([
      User.findById(reqDoc.userId)
        .select("name email role isSuperAdmin")
        .lean(),
      User.findById(actorId).select("email role isSuperAdmin").lean(),
    ]);
    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    const targetIsSuper = isSuperAdminUser(targetUser);
    const actorIsPrimary = isPrimarySuperAdminEmail(actorEmail);
    const actorIsSuper = isSuperAdminUser({
      email: actorEmail,
      role: actorDb?.role,
      isSuperAdmin: actorDb?.isSuperAdmin,
    });
    if (
      (isPrimarySuperAdminEmail(targetUser.email) && !actorIsPrimary) ||
      (targetIsSuper && !actorIsSuper)
    ) {
      return NextResponse.json(
        { error: "Only a super admin can review a super admin name request." },
        { status: 403 }
      );
    }

    if (action === "approve") {
      await User.findByIdAndUpdate(reqDoc.userId, {
        $set: { name: reqDoc.requestedName },
      });
    }

    reqDoc.status = action === "approve" ? "approved" : "rejected";
    reqDoc.reviewedBy = new mongoose.Types.ObjectId(actorId);
    reqDoc.reviewedByEmail = actorEmail;
    reqDoc.reviewNote = reviewNote;
    reqDoc.reviewedAt = new Date();
    await reqDoc.save();

    await logAdminAction({
      actorId,
      actorEmail,
      action:
        action === "approve" ? "approve_name_change" : "reject_name_change",
      targetType: "user",
      targetLabel: targetUser.email || targetUser.name,
      details: `${reqDoc.currentName} -> ${reqDoc.requestedName}${reviewNote ? ` (${reviewNote})` : ""}`,
    });

    const recipientId = reqDoc.userId.toString();
    const actorName = session.user.name || "Admin";
    const notifTitle =
      action === "approve"
        ? "Display name change approved"
        : "Display name change rejected";
    const notifBody =
      action === "approve"
        ? `Your display name is now ${reqDoc.requestedName}.`
        : reviewNote || `Requested name: ${reqDoc.requestedName}`;
    after(async () => {
      await createNotification({
        recipientId,
        actorId,
        actorName,
        type: "name_review",
        title: notifTitle,
        body: notifBody,
        link: "/",
      });
    });

    return NextResponse.json({
      request: {
        _id: reqDoc._id.toString(),
        status: reqDoc.status,
        reviewedByEmail: reqDoc.reviewedByEmail,
        reviewNote: reqDoc.reviewNote,
        reviewedAt: reqDoc.reviewedAt,
      },
    });
  } catch (err) {
    console.error("PATCH /api/admin/name-requests/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to review name change request." },
      { status: 500 }
    );
  }
}
