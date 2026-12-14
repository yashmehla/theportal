import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isModOrAdminSession, isSuperAdminEmail } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { AuditLog } from "@/models/AuditLog";
import { Comment } from "@/models/Comment";
import { Community } from "@/models/Community";
import { Post } from "@/models/Post";
import { User } from "@/models/User";

export async function GET() {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    await connectDB();

    const [
      usersCount,
      communitiesCount,
      postsCount,
      commentsCount,
      users,
      communities,
      posts,
      auditLogs,
    ] = await Promise.all([
      User.countDocuments(),
      Community.countDocuments(),
      Post.countDocuments(),
      Comment.countDocuments(),
      User.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .select(
          "name email department batchYear role isBanned timeoutUntil createdAt"
        )
        .lean(),
      Community.find().sort({ type: 1, name: 1 }).lean(),
      Post.find()
        .sort({ isPinned: -1, createdAt: -1 })
        .limit(50)
        .populate("authorId", "name email department batchYear")
        .populate("communityId", "slug name")
        .lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);

    return NextResponse.json({
      stats: {
        usersCount,
        communitiesCount,
        postsCount,
        commentsCount,
      },
      users: users.map((u) => ({
        _id: u._id.toString(),
        name: u.name,
        email: u.email,
        department: u.department,
        batchYear: u.batchYear,
        role: u.role,
        isSuperAdmin: isSuperAdminEmail(u.email),
        isBanned: Boolean(u.isBanned),
        timeoutUntil: u.timeoutUntil ? u.timeoutUntil.toISOString() : null,
        createdAt: u.createdAt,
      })),
      communities: communities.map((c) => ({
        _id: c._id.toString(),
        slug: c.slug,
        name: c.name,
        description: c.description,
        type: c.type,
        icon: c.icon,
        flairs: c.flairs,
        memberCount: c.memberCount,
      })),
      posts: posts.map((p) => ({
        _id: p._id.toString(),
        title: p.title,
        flair: p.flair,
        score: p.score,
        commentsCount: p.commentsCount,
        isPinned: Boolean(p.isPinned),
        isLocked: Boolean(p.isLocked),
        createdAt: p.createdAt,
        author: p.authorId,
        community: p.communityId,
      })),
      auditLogs: auditLogs.map((l) => ({
        _id: l._id.toString(),
        actorEmail: l.actorEmail,
        action: l.action,
        targetType: l.targetType,
        targetLabel: l.targetLabel,
        details: l.details,
        createdAt: l.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview." },
      { status: 500 }
    );
  }
}
