import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isModOrAdminSession, logAdminAction } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getPusherServer } from "@/lib/pusher";
import { ChatMessage } from "@/models/ChatMessage";
import { Comment } from "@/models/Comment";
import { Community } from "@/models/Community";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function GET(req: Request) {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type")?.trim() || "posts";
    const q = searchParams.get("q")?.trim() || "";
    const communitySlug = searchParams.get("community")?.trim() || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(
      60,
      Math.max(10, parseInt(searchParams.get("limit") || "25", 10) || 25)
    );

    await connectDB();

    let commId: mongoose.Types.ObjectId | null = null;
    if (communitySlug && communitySlug !== "all") {
      const comm = await Community.findOne({ slug: communitySlug })
        .select("_id")
        .lean();
      if (!comm) {
        return NextResponse.json({ items: [], total: 0, page, totalPages: 1 });
      }
      commId = comm._id;
    }

    const safeRe = q
      ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
      : null;

    if (type === "comments") {
      const filter: Record<string, unknown> = {};
      if (safeRe) filter.content = safeRe;
      if (commId) {
        const postIds = await Post.find({ communityId: commId })
          .select("_id")
          .lean();
        filter.postId = { $in: postIds.map((p) => p._id) };
      }

      const [rows, total] = await Promise.all([
        Comment.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate("authorId", "name email department")
          .populate("postId", "title")
          .lean(),
        Comment.countDocuments(filter),
      ]);

      return NextResponse.json({
        items: rows.map((c) => {
          const author = c.authorId as unknown as {
            name?: string;
            email?: string;
            department?: string;
          } | null;
          const post = c.postId as unknown as {
            _id?: mongoose.Types.ObjectId;
            title?: string;
          } | null;
          return {
            _id: c._id.toString(),
            content: c.content,
            score: c.score,
            createdAt: c.createdAt,
            author: {
              name: author?.name || "Unknown",
              email: author?.email || "",
              department: author?.department || "",
            },
            post: {
              _id: post?._id?.toString() || "",
              title: post?.title || "Deleted post",
            },
          };
        }),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    if (type === "chat") {
      const filter: Record<string, unknown> = { isDeleted: { $ne: true } };
      if (commId) filter.communityId = commId;
      if (safeRe) filter.content = safeRe;

      const [rows, total] = await Promise.all([
        ChatMessage.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate("authorId", "name email department")
          .populate("communityId", "slug name")
          .lean(),
        ChatMessage.countDocuments(filter),
      ]);

      return NextResponse.json({
        items: rows.map((m) => {
          const author = m.authorId as unknown as {
            _id?: mongoose.Types.ObjectId;
            name?: string;
            email?: string;
            department?: string;
          } | null;
          const comm = m.communityId as unknown as {
            slug?: string;
            name?: string;
          } | null;
          return {
            _id: m._id.toString(),
            content: m.content,
            createdAt: m.createdAt,
            author: {
              _id: author?._id?.toString() || "",
              name: author?.name || "Unknown",
              email: author?.email || "",
              department: author?.department || "",
            },
            community: {
              slug: comm?.slug || "",
              name: comm?.name || "Room",
            },
          };
        }),
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    // Default: posts
    const filter: Record<string, unknown> = {};
    if (commId) filter.communityId = commId;
    if (safeRe) {
      filter.$or = [{ title: safeRe }, { content: safeRe }, { flair: safeRe }];
    }

    const [rows, total] = await Promise.all([
      Post.find(filter)
        .sort({ isPinned: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("authorId", "name email department")
        .populate("communityId", "slug name")
        .lean(),
      Post.countDocuments(filter),
    ]);

    return NextResponse.json({
      items: rows.map((p) => {
        const author = p.authorId as unknown as {
          name?: string;
          email?: string;
          department?: string;
        } | null;
        const comm = p.communityId as unknown as {
          slug?: string;
          name?: string;
        } | null;
        return {
          _id: p._id.toString(),
          title: p.title,
          flair: p.flair,
          score: p.score,
          commentsCount: p.commentsCount,
          isPinned: Boolean(p.isPinned),
          isLocked: Boolean(p.isLocked),
          createdAt: p.createdAt,
          author: {
            name: author?.name || "Unknown",
            email: author?.email || "",
            department: author?.department || "",
          },
          community: {
            slug: comm?.slug || "",
            name: comm?.name || "Campus",
          },
        };
      }),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error("GET /api/admin/content error:", err);
    return NextResponse.json(
      { error: "Failed to load content." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!isModOrAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids
          .map((x: unknown) => String(x))
          .filter((x: string) => mongoose.isValidObjectId(x))
          .slice(0, 50)
      : [];
    const action = String(body.action ?? "");

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "No valid items selected." },
        { status: 400 }
      );
    }

    await connectDB();
    const objectIds = ids.map((id) => new mongoose.Types.ObjectId(id));

    if (action === "pin" || action === "unpin") {
      await Post.updateMany(
        { _id: { $in: objectIds } },
        { $set: { isPinned: action === "pin" } }
      );
    } else if (action === "lock" || action === "unlock") {
      await Post.updateMany(
        { _id: { $in: objectIds } },
        { $set: { isLocked: action === "lock" } }
      );
    } else if (action === "move") {
      const slug = String(body.communitySlug ?? "").trim();
      const targetComm = await Community.findOne({ slug }).select("_id").lean();
      if (!targetComm) {
        return NextResponse.json(
          { error: "Target space not found." },
          { status: 404 }
        );
      }
      await Post.updateMany(
        { _id: { $in: objectIds } },
        { $set: { communityId: targetComm._id } }
      );
    } else {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: `BULK_POST_${action.toUpperCase()}`,
      targetType: "post",
      targetLabel: `${ids.length} posts`,
      details: body.communitySlug ? `target=::${body.communitySlug}` : "",
    });

    return NextResponse.json({ ok: true, count: ids.length });
  } catch (err) {
    console.error("PATCH /api/admin/content error:", err);
    return NextResponse.json(
      { error: "Failed to apply bulk action." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!isModOrAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }
  const actorId = session.user.id;

  try {
    const body = await req.json();
    const type = String(body.type ?? "posts");
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids
          .map((x: unknown) => String(x))
          .filter((x: string) => mongoose.isValidObjectId(x))
          .slice(0, 50)
      : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "No valid items selected." },
        { status: 400 }
      );
    }

    await connectDB();
    const objectIds = ids.map((id) => new mongoose.Types.ObjectId(id));

    if (type === "comments") {
      const comments = await Comment.find({ _id: { $in: objectIds } })
        .select("_id postId authorId")
        .lean();
      const postDec = new Map<string, number>();
      for (const c of comments) {
        const pid = c.postId.toString();
        postDec.set(pid, (postDec.get(pid) ?? 0) + 1);
      }

      await Promise.all([
        Comment.deleteMany({ _id: { $in: objectIds } }),
        Vote.deleteMany({ targetId: { $in: objectIds }, targetType: "comment" }),
        ...Array.from(postDec.entries()).map(([pid, count]) =>
          Post.updateOne(
            { _id: pid },
            { $inc: { commentsCount: -count } }
          )
        ),
      ]);

      const hasOthers = comments.some(
        (c) => c.authorId?.toString() !== actorId
      );
      if (hasOthers) {
        await logAdminAction({
          actorId: session.user.id,
          actorEmail: session.user.email || "",
          action: "BULK_DELETE_COMMENTS",
          targetType: "comment",
          targetLabel: `${comments.length} comments`,
        });
      }

      return NextResponse.json({ deleted: comments.length });
    }

    if (type === "chat") {
      const msgs = await ChatMessage.find({ _id: { $in: objectIds } })
        .populate("communityId", "slug")
        .lean();
      const ownLabel = session.user.name || session.user.email || "User";
      const modLabel = `${session.user.name || session.user.email} (Mod)`;
      const ownMsgIds = msgs
        .filter((m) => m.authorId?.toString() === actorId)
        .map((m) => m._id);
      const otherMsgIds = msgs
        .filter((m) => m.authorId?.toString() !== actorId)
        .map((m) => m._id);

      await Promise.all([
        ownMsgIds.length > 0
          ? ChatMessage.updateMany(
              { _id: { $in: ownMsgIds } },
              {
                $set: {
                  content: "",
                  isDeleted: true,
                  deletedBy: ownLabel,
                },
              }
            )
          : Promise.resolve(),
        otherMsgIds.length > 0
          ? ChatMessage.updateMany(
              { _id: { $in: otherMsgIds } },
              {
                $set: {
                  content: "",
                  isDeleted: true,
                  deletedBy: modLabel,
                },
              }
            )
          : Promise.resolve(),
      ]);

      const pusher = getPusherServer();
      if (pusher) {
        await Promise.all(
          msgs.map((m) => {
            const comm = m.communityId as unknown as { slug?: string } | null;
            if (!comm?.slug) return Promise.resolve();
            const label =
              m.authorId?.toString() === actorId ? ownLabel : modLabel;
            return pusher
              .trigger(`chat-${comm.slug}`, "delete-message", {
                messageId: m._id.toString(),
                deletedBy: label,
              })
              .catch(() => {});
          })
        );
      }

      if (otherMsgIds.length > 0) {
        await logAdminAction({
          actorId: session.user.id,
          actorEmail: session.user.email || "",
          action: "BULK_DELETE_CHAT",
          targetType: "chat",
          targetLabel: `${otherMsgIds.length} messages`,
        });
      }

      return NextResponse.json({ deleted: msgs.length });
    }

    // Default: posts
    const [postsToDelete, commentIds] = await Promise.all([
      Post.find({ _id: { $in: objectIds } }).select("_id authorId").lean(),
      Comment.find({ postId: { $in: objectIds } }).select("_id").lean(),
    ]);
    await Promise.all([
      Comment.deleteMany({ postId: { $in: objectIds } }),
      Vote.deleteMany({ targetId: { $in: objectIds }, targetType: "post" }),
      Vote.deleteMany({
        targetId: { $in: commentIds.map((c) => c._id) },
        targetType: "comment",
      }),
      Post.deleteMany({ _id: { $in: objectIds } }),
    ]);

    const hasOtherPosts = postsToDelete.some(
      (p) => p.authorId?.toString() !== actorId
    );
    if (hasOtherPosts) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail: session.user.email || "",
        action: "BULK_DELETE_POSTS",
        targetType: "post",
        targetLabel: `${ids.length} posts`,
      });
    }

    return NextResponse.json({ deleted: ids.length });
  } catch (err) {
    console.error("DELETE /api/admin/content error:", err);
    return NextResponse.json(
      { error: "Failed to delete items." },
      { status: 500 }
    );
  }
}
