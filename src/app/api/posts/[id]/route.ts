import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PREVIEW_COMMENTS, PREVIEW_POSTS } from "@/lib/preview-data";
import { Comment } from "@/models/Comment";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!process.env.MONGODB_URI) {
    const post = PREVIEW_POSTS.find((p) => p._id === id) ?? null;
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    const others = PREVIEW_POSTS.filter((p) => p._id !== id);
    const relatedPosts = others
      .filter(
        (p) =>
          p.community.slug === post.community.slug || p.flair === post.flair
      )
      .slice(0, 4);
    const latestPosts = [...others]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 4);

    return NextResponse.json({
      post,
      comments: PREVIEW_COMMENTS[id] ?? [],
      relatedPosts: relatedPosts.length > 0 ? relatedPosts : others.slice(0, 3),
      latestPosts,
      previewMode: true,
    });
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
