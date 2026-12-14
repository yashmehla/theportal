import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import {
  canManageUser,
  getRoleRank,
  isAdminSession,
  isModOrAdminSession,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!isModOrAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    const body = await req.json();

    await connectDB();
    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const actorRole = (session.user as unknown as { role?: string }).role;
    const actorEmail = session.user.email ?? "";

    const permission = canManageUser({
      actorId: session.user.id,
      actorRole,
      actorEmail,
      targetId: target._id.toString(),
      targetRole: target.role,
      targetEmail: target.email,
    });

    if (!permission.allowed) {
      return NextResponse.json({ error: permission.reason }, { status: 403 });
    }

    const actions: string[] = [];

    if (typeof body.role === "string") {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Only admins can change user roles." },
          { status: 403 }
        );
      }
      if (!["student", "faculty", "mod", "admin"].includes(body.role)) {
        return NextResponse.json({ error: "Invalid role." }, { status: 400 });
      }
      const actorRank = getRoleRank(actorRole, actorEmail);
      const requestedRank = getRoleRank(body.role, null);
      if (requestedRank >= actorRank) {
        return NextResponse.json(
          {
            error:
              "You can only assign roles strictly lower than your own rank.",
          },
          { status: 403 }
        );
      }
      if (target.role !== body.role) {
        actions.push(`role: ${target.role} -> ${body.role}`);
        target.role = body.role;
      }
    }

    if (typeof body.isBanned === "boolean" && target.isBanned !== body.isBanned) {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Only admins can ban or unban users." },
          { status: 403 }
        );
      }
      actions.push(body.isBanned ? "banned" : "unbanned");
      target.isBanned = body.isBanned;
    }

    if (typeof body.timeoutMinutes === "number") {
      if (body.timeoutMinutes <= 0) {
        target.timeoutUntil = null;
        target.moderationStrikes = 0;
        actions.push("cleared timeout");
      } else {
        const mins = Math.min(10080, Math.floor(body.timeoutMinutes));
        target.timeoutUntil = new Date(Date.now() + mins * 60000);
        actions.push(`timed out ${mins}m`);
      }
    }

    await target.save();

    if (actions.length > 0) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail,
        action: "UPDATE_USER",
        targetType: "user",
        targetLabel: target.email,
        details: actions.join(", "),
      });
    }

    return NextResponse.json({
      user: {
        _id: target._id.toString(),
        name: target.name,
        email: target.email,
        department: target.department,
        batchYear: target.batchYear,
        role: target.role,
        isBanned: Boolean(target.isBanned),
        timeoutUntil: target.timeoutUntil
          ? target.timeoutUntil.toISOString()
          : null,
      },
    });
  } catch (err) {
    console.error("PATCH /api/admin/users/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update user." },
      { status: 500 }
    );
  }
}
