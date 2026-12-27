import { NextResponse, after } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { enforceModeration } from "@/lib/moderation";
import { createNotification } from "@/lib/notifications";
import { getPublicSiteConfig } from "@/lib/site-config";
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
    const rawParentId = body.parentId ? String(body.parentId).trim() : null;
    const parentId =
      rawParentId && mongoose.isValidObjectId(rawParentId)
        ? rawParentId
        : null;

    if (!content) {
      return NextResponse.json(
        { error: "Comment content cannot be empty." },
        { status: 400 }
      );
    }

    await connectDB();
    const siteConfig = await getPublicSiteConfig();
    if (siteConfig.readOnlyMode && !isAdminSession(session)) {
      return NextResponse.json(
        { error: siteConfig.readOnlyMessage || "Portal is in read-only mode." },
        { status: 503 }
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

    const modResult = await enforceModeration({
      userId: session.user.id,
      userEmail: session.user.email || "",
      texts: [content],
      targetType: "comment",
    });
    if (!modResult.allowed) {
      return NextResponse.json(
        { error: modResult.error },
        { status: modResult.status ?? 403 }
      );
    }
    const [cleanContent] = modResult.censoredTexts;

    const comment = await Comment.create({
      postId: post._id,
      parentId,
      authorId: session.user.id,
      content: cleanContent,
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
      .populate(
        "authorId",
        "name department batchYear role image emailVerified"
      )
      .lean();

    const actorName =
      (populated?.authorId as unknown as { name?: string } | null)?.name ||
      session.user.name ||
      "JMIT Student";
    const snippet = cleanContent.slice(0, 120);
    const postLink = `/post/${post._id.toString()}`;
    const postAuthorId = post.authorId.toString();

    let parentAuthorId: string | null = null;
    if (parentId) {
      const parentComment = await Comment.findOne({
        _id: parentId,
        postId: post._id,
      })
        .select("authorId")
        .lean();
      if (parentComment?.authorId) {
        parentAuthorId = parentComment.authorId.toString();
      }
    }

    const notifyTasks: Promise<void>[] = [];
    if (parentAuthorId && parentAuthorId !== session.user.id) {
      notifyTasks.push(
        createNotification({
          recipientId: parentAuthorId,
          actorId: session.user.id,
          actorName,
          type: "comment_reply",
          title: `${actorName} replied to your comment`,
          body: snippet,
          link: postLink,
        })
      );
    }
    if (
      postAuthorId !== session.user.id &&
      postAuthorId !== parentAuthorId
    ) {
      notifyTasks.push(
        createNotification({
          recipientId: postAuthorId,
          actorId: session.user.id,
          actorName,
          type: "post_comment",
          title: `${actorName} commented on "${post.title.slice(0, 50)}"`,
          body: snippet,
          link: postLink,
        })
      );
    }
    if (notifyTasks.length > 0) {
      after(async () => {
        await Promise.all(notifyTasks);
      });
    }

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
