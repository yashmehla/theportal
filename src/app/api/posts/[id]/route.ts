import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Comment } from "@/models/Comment";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }
  try {
    await connectDB();

    const post = await Post.findById(id)
      .populate("authorId", "name department batchYear role image")
      .populate("communityId", "slug name icon type")
      .lean();

    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const [comments, relatedRaw, latestRaw] = await Promise.all([
      Comment.find({ postId: post._id })
        .sort({ score: -1, createdAt: 1 })
        .populate("authorId", "name department batchYear role image")
        .lean(),
      Post.find({
        _id: { $ne: post._id },
        $or: [{ communityId: post.communityId }, { flair: post.flair }],
      })
        .sort({ score: -1, createdAt: -1 })
        .limit(4)
        .populate("communityId", "slug name icon type")
        .lean(),
      Post.find({ _id: { $ne: post._id } })
        .sort({ createdAt: -1 })
        .limit(4)
        .populate("communityId", "slug name icon type")
        .lean(),
    ]);

    const session = await auth();
    let commentVotes = new Map<string, 1 | -1>();
    let postVote = 0;

    if (session?.user?.id) {
      const targetIds = [post._id, ...comments.map((c) => c._id)];
      const votes = await Vote.find({
        userId: session.user.id,
        targetId: { $in: targetIds },
      }).lean();

      for (const v of votes) {
        if (v.targetType === "post" && v.targetId.equals(post._id)) {
          postVote = v.value;
        } else if (v.targetType === "comment") {
          commentVotes.set(v.targetId.toString(), v.value);
        }
      }
    }

    return NextResponse.json({
      post: {
        _id: post._id.toString(),
        title: post.title,
        content: post.content,
        flair: post.flair,
        mediaUrl: post.mediaUrl ?? null,
        score: post.score,
        commentsCount: post.commentsCount,
        isPinned: Boolean(post.isPinned),
        createdAt: post.createdAt,
        userVote: postVote,
        author: post.authorId,
        community: post.communityId,
      },
      comments: comments.map((c) => ({
        _id: c._id.toString(),
        postId: c.postId.toString(),
        parentId: c.parentId ? c.parentId.toString() : null,
        content: c.content,
        score: c.score,
        createdAt: c.createdAt,
        userVote: commentVotes.get(c._id.toString()) ?? 0,
        author: c.authorId,
      })),
      relatedPosts: relatedRaw.map((p) => ({
        _id: p._id.toString(),
        title: p.title,
        flair: p.flair,
        score: p.score,
        commentsCount: p.commentsCount,
        createdAt: p.createdAt,
        community: p.communityId,
      })),
      latestPosts: latestRaw.map((p) => ({
        _id: p._id.toString(),
        title: p.title,
        flair: p.flair,
        score: p.score,
        commentsCount: p.commentsCount,
        createdAt: p.createdAt,
        community: p.communityId,
      })),
    });
  } catch (err) {
    console.error("GET /api/posts/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load thread." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    await connectDB();

    const updated = await Post.findByIdAndUpdate(
      id,
      { $set: { isPinned: Boolean(body.isPinned) } },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    return NextResponse.json({ isPinned: Boolean(updated.isPinned) });
  } catch (err) {
    console.error("PATCH /api/posts/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update post." },
      { status: 500 }
    );
  }
}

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
    await connectDB();

    const post = await Post.findById(id);
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const isOwner = post.authorId.toString() === session.user.id;
    if (!isOwner && !isAdminSession(session)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const commentIds = await Comment.find({ postId: post._id })
      .select("_id")
      .lean();

    await Promise.all([
      Comment.deleteMany({ postId: post._id }),
      Vote.deleteMany({ targetId: post._id, targetType: "post" }),
      Vote.deleteMany({
        targetId: { $in: commentIds.map((c) => c._id) },
        targetType: "comment",
      }),
      Post.deleteOne({ _id: post._id }),
    ]);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/posts/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete post." },
      { status: 500 }
    );
  }
}
