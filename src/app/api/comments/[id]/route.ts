import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import {
  getRoleRank,
  isModOrAdminSession,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Comment } from "@/models/Comment";
import { Post } from "@/models/Post";
import { User } from "@/models/User";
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

    if (!isOwner) {
      const [commentAuthor, actorDb] = await Promise.all([
        User.findById(comment.authorId)
          .select("email role isSuperAdmin")
          .lean(),
        User.findById(session.user.id)
          .select("email role isSuperAdmin")
          .lean(),
      ]);
      if (commentAuthor) {
        const actorRank = getRoleRank(
          actorDb?.role ?? (session.user as unknown as { role?: string }).role,
          actorDb?.email ?? session.user.email,
          Boolean(actorDb?.isSuperAdmin)
        );
        const authorRank = getRoleRank(
          commentAuthor.role,
          commentAuthor.email,
          Boolean(commentAuthor.isSuperAdmin)
        );
        if (actorRank < authorRank) {
          return NextResponse.json(
            { error: "Cannot delete a comment from a higher-ranked staff member." },
            { status: 403 }
          );
        }
      }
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

    if (!isOwner) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail: session.user.email || "",
        action: "DELETE_COMMENT",
        targetType: "comment",
        targetLabel: comment.postId.toString(),
        details: comment.content.slice(0, 60),
      });
    }

    return NextResponse.json({ deletedIds: deleteIds.map((d) => d.toString()) });
  } catch (err) {
    console.error("DELETE /api/comments/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete comment." },
      { status: 500 }
    );
  }
}
