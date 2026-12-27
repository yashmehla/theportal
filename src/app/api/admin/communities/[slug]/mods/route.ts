import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  canManageUser,
  isAdminSession,
  isSuperAdminEmail,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";
import { User } from "@/models/User";

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const { slug } = await context.params;
    const body = await req.json();
    const userEmail = String(body.userEmail ?? "").trim().toLowerCase();
    const action = body.action === "revoke" ? "revoke" : "assign";

    if (!userEmail) {
      return NextResponse.json(
        { error: "User email is required." },
        { status: 400 }
      );
    }

    await connectDB();
    const [community, targetUser] = await Promise.all([
      Community.findOne({ slug }).lean(),
      User.findOne({ email: userEmail }).lean(),
    ]);

    if (!community) {
      return NextResponse.json({ error: "Space not found." }, { status: 404 });
    }
    if (!targetUser) {
      return NextResponse.json(
        { error: "No user found with that email." },
        { status: 404 }
      );
    }

    const actorEmail = session.user.email || "";
    const actorRole = (session.user as unknown as { role?: string }).role;
    if (
      action === "revoke" &&
      (isSuperAdminEmail(targetUser.email) ||
        !canManageUser({
          actorId: session.user.id,
          actorRole,
          actorEmail,
          targetId: targetUser._id.toString(),
          targetRole: targetUser.role,
          targetEmail: targetUser.email,
        }).allowed)
    ) {
      return NextResponse.json(
        { error: "You cannot revoke channel moderator status for this account." },
        { status: 403 }
      );
    }

    const existing = await Membership.findOne({
      userId: targetUser._id,
      communityId: community._id,
    });

    if (action === "assign") {
      if (existing) {
        existing.role = "mod";
        await existing.save();
      } else {
        await Membership.create({
          userId: targetUser._id,
          communityId: community._id,
          role: "mod",
        });
        await Community.updateOne(
          { _id: community._id },
          { $inc: { memberCount: 1 } }
        );
      }
    } else if (existing) {
      existing.role = "member";
      await existing.save();
    }

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action:
        action === "assign" ? "CHANNEL_MOD_ASSIGN" : "CHANNEL_MOD_REVOKE",
      targetType: "space",
      targetLabel: `::${slug}`,
      details: `${targetUser.email}`,
    });

    return NextResponse.json({
      ok: true,
      user: {
        userId: targetUser._id.toString(),
        name: targetUser.name,
        email: targetUser.email,
        role: action === "assign" ? "mod" : "member",
      },
    });
  } catch (err) {
    console.error("POST /api/admin/communities/[slug]/mods error:", err);
    return NextResponse.json(
      { error: "Failed to update channel moderator." },
      { status: 500 }
    );
  }
}
