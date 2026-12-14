import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { Comment } from "@/models/Comment";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    const body = await req.json();
    const content = String(body.content ?? "").trim();
    const parentId = body.parentId ? String(body.parentId) : null;

    if (!content) {
      return NextResponse.json(
        { error: "Comment content cannot be empty." },
        { status: 400 }
      );
    }

    await connectDB();
    const { User } = await import("@/models/User");
    const dbUser = await User.findById(session.user.id).select("isBanned").lean();
    if (dbUser?.isBanned) {
      return NextResponse.json(
        { error: "Your account has been suspended." },
        { status: 403 }
      );
    }

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    if (post.isLocked && !isAdminSession(session)) {
      return NextResponse.json(
        { error: "Comments are locked on this post." },
        { status: 403 }
      );
    }

    const comment = await Comment.create({
      postId: post._id,
      parentId,
      authorId: session.user.id,
      content,
      score: 1,
    });

    await Promise.all([
      Post.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } }),
      Vote.create({
        userId: session.user.id,
        targetId: comment._id,
        targetType: "comment",
        value: 1,
      }),
    ]);

    const populated = await Comment.findById(comment._id)
      .populate("authorId", "name department batchYear role image")
      .lean();

    return NextResponse.json(
      {
        comment: {
          _id: comment._id.toString(),
          postId: post._id.toString(),
          parentId,
          content: comment.content,
          score: comment.score,
          createdAt: comment.createdAt,
          userVote: 1,
          author: populated?.authorId,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/posts/[id]/comments error:", err);
    return NextResponse.json(
      { error: "Failed to post comment." },
      { status: 500 }
    );
  }
}
