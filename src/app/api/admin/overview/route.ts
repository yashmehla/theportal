import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Comment } from "@/models/Comment";
import { Community } from "@/models/Community";
import { Post } from "@/models/Post";
import { User } from "@/models/User";

export async function GET() {
  const session = await auth();
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await connectDB();

    const [usersCount, communitiesCount, postsCount, commentsCount, users, communities] =
      await Promise.all([
        User.countDocuments(),
        Community.countDocuments(),
        Post.countDocuments(),
        Comment.countDocuments(),
        User.find()
          .sort({ createdAt: -1 })
          .limit(100)
          .select("name email department batchYear role isBanned createdAt")
          .lean(),
        Community.find().sort({ type: 1, name: 1 }).lean(),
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
        isBanned: Boolean(u.isBanned),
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
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview." },
      { status: 500 }
    );
  }
}
