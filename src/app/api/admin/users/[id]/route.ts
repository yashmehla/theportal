import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import {
  canManageUser,
  getRoleRank,
  isAdminSession,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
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
      if (!["student", "faculty", "admin"].includes(body.role)) {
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
      actions.push(body.isBanned ? "banned" : "unbanned");
      target.isBanned = body.isBanned;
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
