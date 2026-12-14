import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isModOrAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Comment } from "@/models/Comment";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Comment not found." },
        { status: 404 }
      );
    }
    await connectDB();

    const comment = await Comment.findById(id);
    if (!comment) {
      return NextResponse.json(
        { error: "Comment not found." },
        { status: 404 }
      );
    }

    const isOwner = comment.authorId.toString() === session.user.id;
    if (!isOwner && !isModOrAdminSession(session)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const replies = await Comment.find({ parentId: comment._id })
      .select("_id")
      .lean();
    const deleteIds = [comment._id, ...replies.map((r) => r._id)];

    await Promise.all([
      Comment.deleteMany({ _id: { $in: deleteIds } }),
      Vote.deleteMany({ targetId: { $in: deleteIds }, targetType: "comment" }),
      Post.updateOne(
        { _id: comment.postId, commentsCount: { $gte: deleteIds.length } },
        { $inc: { commentsCount: -deleteIds.length } }
      ),
    ]);

    return NextResponse.json({ deletedIds: deleteIds.map((d) => d.toString()) });
  } catch (err) {
    console.error("DELETE /api/comments/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete comment." },
      { status: 500 }
    );
  }
}
