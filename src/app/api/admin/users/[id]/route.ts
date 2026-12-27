import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth, invalidateUserAuthCache } from "@/lib/auth";
import {
  canManageUser,
  getRoleRank,
  isAdminSession,
  isModOrAdminSession,
  isPrimarySuperAdminEmail,
  isSuperAdminUser,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { ChatMessage } from "@/models/ChatMessage";
import { ChatReport } from "@/models/ChatReport";
import { Comment } from "@/models/Comment";
import { Membership } from "@/models/Membership";
import { NameChangeRequest } from "@/models/NameChangeRequest";
import { Post } from "@/models/Post";
import { User } from "@/models/User";
import { Vote } from "@/models/Vote";
import { ONLINE_WINDOW_MS } from "@/lib/presence";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await connectDB();
    const user = await User.findById(id)
      .select(
        "name email department batchYear role isSuperAdmin emailVerified isBanned timeoutUntil moderationStrikes bio lastActiveAt createdAt"
      )
      .lean();

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const uid = new mongoose.Types.ObjectId(id);
    const [
      postsCount,
      commentsCount,
      chatsCount,
      reportsAgainstCount,
      recentPosts,
      recentChats,
      memberships,
      nameHistory,
    ] = await Promise.all([
      Post.countDocuments({ authorId: uid }),
      Comment.countDocuments({ authorId: uid }),
      ChatMessage.countDocuments({ authorId: uid, isDeleted: { $ne: true } }),
      ChatReport.countDocuments({ reportedUserId: uid }),
      Post.find({ authorId: uid })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate("communityId", "slug name")
        .lean(),
      ChatMessage.find({ authorId: uid, isDeleted: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate("communityId", "slug name")
        .lean(),
      Membership.find({ userId: uid })
        .populate("communityId", "slug name type")
        .lean(),
      NameChangeRequest.find({ userId: uid })
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const lastActiveMs = user.lastActiveAt
      ? new Date(user.lastActiveAt).getTime()
      : 0;

    return NextResponse.json({
      user: {
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        department: user.department || "General",
        batchYear: user.batchYear || "",
        role: user.role,
        isSuperAdmin: isSuperAdminUser(user),
        isPrimarySuperAdmin: isPrimarySuperAdminEmail(user.email),
        emailVerified: Boolean(user.emailVerified),
        isBanned: Boolean(user.isBanned),
        timeoutUntil: user.timeoutUntil
          ? new Date(user.timeoutUntil).toISOString()
          : null,
        moderationStrikes: Number(user.moderationStrikes || 0),
        bio: user.bio || "",
        isOnline: Boolean(
          lastActiveMs && Date.now() - lastActiveMs <= ONLINE_WINDOW_MS
        ),
        lastActiveAt: user.lastActiveAt
          ? new Date(user.lastActiveAt).toISOString()
          : null,
        createdAt: user.createdAt,
      },
      activity: {
        postsCount,
        commentsCount,
        chatsCount,
        reportsAgainstCount,
      },
      recentPosts: recentPosts.map((p) => {
        const comm = p.communityId as unknown as {
          slug?: string;
          name?: string;
        } | null;
        return {
          _id: p._id.toString(),
          title: p.title,
          flair: p.flair,
          score: p.score,
          createdAt: p.createdAt,
          communitySlug: comm?.slug || "",
          communityName: comm?.name || "Campus",
        };
      }),
      recentChats: recentChats.map((c) => {
        const comm = c.communityId as unknown as {
          slug?: string;
          name?: string;
        } | null;
        return {
          _id: c._id.toString(),
          content: c.content,
          createdAt: c.createdAt,
          communitySlug: comm?.slug || "",
          communityName: comm?.name || "Room",
        };
      }),
      memberships: memberships
        .map((m) => {
          const comm = m.communityId as unknown as {
            slug?: string;
            name?: string;
            type?: string;
          } | null;
          if (!comm?.slug) return null;
          return {
            slug: comm.slug,
            name: comm.name || comm.slug,
            type: comm.type || "club",
            role: m.role,
          };
        })
        .filter(Boolean),
      nameHistory: nameHistory.map((n) => ({
        _id: n._id.toString(),
        currentName: n.currentName,
        requestedName: n.requestedName,
        status: n.status,
        reviewNote: n.reviewNote || "",
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/users/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load user dossier." },
      { status: 500 }
    );
  }
}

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
    const [target, actorDb] = await Promise.all([
      User.findById(id),
      User.findById(session.user.id)
        .select("role isSuperAdmin email")
        .lean(),
    ]);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const actorRole =
      actorDb?.role ?? (session.user as unknown as { role?: string }).role;
    const actorEmail = actorDb?.email ?? (session.user.email ?? "");
    const actorIsSuperAdmin = Boolean(actorDb?.isSuperAdmin);

    const permission = canManageUser({
      actorId: session.user.id,
      actorRole,
      actorEmail,
      actorIsSuperAdmin,
      targetId: target._id.toString(),
      targetRole: target.role,
      targetEmail: target.email,
      targetIsSuperAdmin: Boolean(target.isSuperAdmin),
    });

    if (!permission.allowed) {
      return NextResponse.json({ error: permission.reason }, { status: 403 });
    }

    const actions: string[] = [];

    if (typeof body.role === "string") {
      if (!isAdminSession(session) && actorRole !== "admin") {
        return NextResponse.json(
          { error: "Only admins can change user roles." },
          { status: 403 }
        );
      }
      if (
        !["student", "faculty", "mod", "admin", "superadmin"].includes(
          body.role
        )
      ) {
        return NextResponse.json({ error: "Invalid role." }, { status: 400 });
      }
      const nextRole = (
        body.role === "superadmin" ? "admin" : body.role
      ) as "student" | "faculty" | "mod" | "admin";
      const nextSuperAdmin = body.role === "superadmin";

      const actorRank = getRoleRank(actorRole, actorEmail, actorIsSuperAdmin);
      const requestedRank = getRoleRank(nextRole, null, nextSuperAdmin);
      if (requestedRank >= actorRank) {
        return NextResponse.json(
          {
            error:
              "You can only assign roles strictly lower than your own rank.",
          },
          { status: 403 }
        );
      }
      const prevLabel = isSuperAdminUser(target) ? "superadmin" : target.role;
      const nextLabel = nextSuperAdmin ? "superadmin" : nextRole;
      if (prevLabel !== nextLabel) {
        actions.push(`role: ${prevLabel} -> ${nextLabel}`);
        target.role = nextRole;
        target.isSuperAdmin = nextSuperAdmin;
      }
    }

    if (
      typeof body.isBanned === "boolean" &&
      target.isBanned !== body.isBanned
    ) {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Only admins can ban or unban users." },
          { status: 403 }
        );
      }
      actions.push(body.isBanned ? "banned" : "unbanned");
      target.isBanned = body.isBanned;
    }

    if (
      typeof body.emailVerified === "boolean" &&
      target.emailVerified !== body.emailVerified
    ) {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Only admins can verify or unverify emails." },
          { status: 403 }
        );
      }
      target.emailVerified = body.emailVerified;
      actions.push(body.emailVerified ? "verified email" : "unverified email");
    }

    if (typeof body.name === "string" && body.name.trim()) {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Only admins can rename users." },
          { status: 403 }
        );
      }
      const nextName = body.name.trim().slice(0, 60);
      if (nextName.length >= 2 && nextName !== target.name) {
        actions.push(`renamed: ${target.name} -> ${nextName}`);
        target.name = nextName;
      }
    }

    if (typeof body.department === "string" && body.department.trim()) {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Only admins can change departments." },
          { status: 403 }
        );
      }
      const nextDept = body.department.trim().slice(0, 40);
      if (nextDept !== target.department) {
        actions.push(`dept: ${target.department} -> ${nextDept}`);
        target.department = nextDept;
      }
    }

    if (body.resetStrikes === true) {
      target.moderationStrikes = 0;
      actions.push("reset strikes");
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

    const note =
      typeof body.note === "string" ? body.note.trim().slice(0, 140) : "";

    await target.save();
    invalidateUserAuthCache(target._id.toString());

    if (actions.length > 0) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail,
        action: "UPDATE_USER",
        targetType: "user",
        targetLabel: target.email,
        details: `${actions.join(", ")}${note ? ` (${note})` : ""}`,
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
        isSuperAdmin: isSuperAdminUser(target),
        isPrimarySuperAdmin: isPrimarySuperAdminEmail(target.email),
        emailVerified: Boolean(target.emailVerified),
        isBanned: Boolean(target.isBanned),
        moderationStrikes: Number(target.moderationStrikes || 0),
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

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session) || !session?.user?.id) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await connectDB();
    const [target, actorDb] = await Promise.all([
      User.findById(id),
      User.findById(session.user.id)
        .select("role isSuperAdmin email")
        .lean(),
    ]);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const actorRole =
      actorDb?.role ?? (session.user as unknown as { role?: string }).role;
    const actorEmail = actorDb?.email ?? (session.user.email ?? "");
    const permission = canManageUser({
      actorId: session.user.id,
      actorRole,
      actorEmail,
      actorIsSuperAdmin: Boolean(actorDb?.isSuperAdmin),
      targetId: target._id.toString(),
      targetRole: target.role,
      targetEmail: target.email,
      targetIsSuperAdmin: Boolean(target.isSuperAdmin),
    });
    if (!permission.allowed) {
      return NextResponse.json({ error: permission.reason }, { status: 403 });
    }

    const uid = target._id;
    await Promise.all([
      Membership.deleteMany({ userId: uid }),
      Vote.deleteMany({ userId: uid }),
      NameChangeRequest.deleteMany({ userId: uid }),
      User.deleteOne({ _id: uid }),
    ]);
    invalidateUserAuthCache(uid.toString());

    await logAdminAction({
      actorId: session.user.id,
      actorEmail,
      action: "DELETE_USER",
      targetType: "user",
      targetLabel: target.email,
      details: `deleted account (${target.name})`,
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/admin/users/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete user." },
      { status: 500 }
    );
  }
}
