import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { enforceModeration } from "@/lib/moderation";
import { NameChangeRequest } from "@/models/NameChangeRequest";
import { User } from "@/models/User";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectDB();
    const latest = await NameChangeRequest.findOne({
      userId: new mongoose.Types.ObjectId(session.user.id),
    })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      request: latest
        ? {
            _id: latest._id.toString(),
            currentName: latest.currentName,
            requestedName: latest.requestedName,
            reason: latest.reason || "",
            status: latest.status,
            reviewNote: latest.reviewNote || "",
            createdAt: latest.createdAt,
            reviewedAt: latest.reviewedAt || null,
          }
        : null,
    });
  } catch (err) {
    console.error("GET /api/profile/name-request error:", err);
    return NextResponse.json(
      { error: "Failed to load name change request." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  try {
    const body = await req.json();
    const requestedName = String(body.requestedName ?? "").trim().slice(0, 60);
    const reason = String(body.reason ?? "").trim().slice(0, 250);

    if (requestedName.length < 2) {
      return NextResponse.json(
        { error: "Requested name must be at least 2 characters." },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findById(userId).select("name email").lean();
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (requestedName === user.name) {
      return NextResponse.json(
        { error: "Requested name matches your current display name." },
        { status: 400 }
      );
    }

    const modResult = await enforceModeration({
      userId,
      userEmail: user.email || session.user.email || "",
      texts: [requestedName, reason],
      targetType: "post",
    });
    if (!modResult.allowed) {
      return NextResponse.json(
        { error: modResult.error },
        { status: modResult.status ?? 403 }
      );
    }

    const existingPending = await NameChangeRequest.exists({
      userId: new mongoose.Types.ObjectId(userId),
      status: "pending",
    });
    if (existingPending) {
      return NextResponse.json(
        { error: "You already have a pending name change request under review." },
        { status: 409 }
      );
    }

    const created = await NameChangeRequest.create({
      userId: new mongoose.Types.ObjectId(userId),
      currentName: user.name,
      requestedName,
      reason,
      status: "pending",
    });

    return NextResponse.json(
      {
        request: {
          _id: created._id.toString(),
          currentName: created.currentName,
          requestedName: created.requestedName,
          reason: created.reason || "",
          status: created.status,
          reviewNote: "",
          createdAt: created.createdAt,
          reviewedAt: null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/profile/name-request error:", err);
    return NextResponse.json(
      { error: "Failed to submit name change request." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectDB();
    await NameChangeRequest.deleteMany({
      userId: new mongoose.Types.ObjectId(session.user.id),
      status: "pending",
    });
    return NextResponse.json({ cancelled: true });
  } catch (err) {
    console.error("DELETE /api/profile/name-request error:", err);
    return NextResponse.json(
      { error: "Failed to cancel request." },
      { status: 500 }
    );
  }
}
