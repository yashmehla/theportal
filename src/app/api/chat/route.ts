import { NextResponse, after } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession, isModOrAdminSession } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { enforceModeration } from "@/lib/moderation";
import { createNotification } from "@/lib/notifications";
import { getPublicSiteConfig } from "@/lib/site-config";
import { getPusherServer } from "@/lib/pusher";
import { ChatMessage } from "@/models/ChatMessage";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";
import { isUserOnline } from "@/lib/presence";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("community")?.trim() || "general";
    const before = searchParams.get("before")?.trim() || "";

    await connectDB();
    const community = await Community.findOne({ slug }).select("_id").lean();
    if (!community) {
      return NextResponse.json({ messages: [], hasMore: false });
    }

    const session = await auth();
    const viewerId = session?.user?.id ?? "";

    if (viewerId && !before) {
      await Membership.updateOne(
        { userId: viewerId, communityId: community._id },
        { $set: { lastReadAt: new Date() } }
      ).catch(() => {});
    }

    const query: Record<string, unknown> = { communityId: community._id };
    if (before && mongoose.isValidObjectId(before)) {
      query._id = { $lt: new mongoose.Types.ObjectId(before) };
    }

    const PAGE_SIZE = 60;
    const rawMessages = await ChatMessage.find(query)
      .sort({ _id: -1 })
      .limit(PAGE_SIZE + 1)
      .populate(
        "authorId",
        "name department batchYear role image emailVerified lastActiveAt"
      )
      .populate({
        path: "replyTo",
        select: "content isDeleted authorId",
        populate: { path: "authorId", select: "name" },
      })
      .lean();

    const hasMore = rawMessages.length > PAGE_SIZE;
    const messages = rawMessages.slice(0, PAGE_SIZE);

    return NextResponse.json({
      hasMore,
      messages: messages.reverse().map((m) => {
        const replyDoc = m.replyTo as unknown as {
          _id?: mongoose.Types.ObjectId;
          content?: string;
          isDeleted?: boolean;
          authorId?: { name?: string };
        } | null;
        return {
          _id: m._id.toString(),
          content: m.content,
          isDeleted: Boolean(m.isDeleted),
          deletedBy: m.deletedBy || undefined,
          replyTo: replyDoc?._id
            ? {
                _id: replyDoc._id.toString(),
                content: replyDoc.content || "",
                isDeleted: Boolean(replyDoc.isDeleted),
                author: { name: replyDoc.authorId?.name || "Student" },
              }
            : null,
          reactions: (m.reactions ?? [])
            .filter((r) => r.userIds && r.userIds.length > 0)
            .map((r) => ({
              key: r.key,
              count: r.userIds.length,
              reacted: viewerId
                ? r.userIds.some((uid) => uid.toString() === viewerId)
                : false,
            })),
          createdAt: m.createdAt,
          author: (() => {
            const a = m.authorId as unknown as {
              _id?: mongoose.Types.ObjectId;
              name?: string;
              department?: string;
              batchYear?: string;
              role?: string;
              image?: string;
              emailVerified?: boolean;
              lastActiveAt?: Date;
            } | null;
            if (!a) return a;
            return {
              _id: a._id?.toString() ?? "",
              name: a.name ?? "JMIT Student",
              department: a.department,
              batchYear: a.batchYear,
              role: a.role,
              image: a.image,
              emailVerified: Boolean(a.emailVerified),
              isOnline: isUserOnline(a.lastActiveAt),
            };
          })(),
        };
      }),
    });
  } catch (err) {
    console.error("GET /api/chat error:", err);
    return NextResponse.json(
      { error: "Failed to load chat." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const slug = String(body.communitySlug ?? "general").trim();
    const content = String(body.content ?? "").trim();
    const rawReplyTo = body.replyTo ? String(body.replyTo).trim() : null;
    const replyTo =
      rawReplyTo && mongoose.isValidObjectId(rawReplyTo) ? rawReplyTo : null;

    if (!content) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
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

    const community = await Community.findOne({ slug })
      .select("_id isChatLocked slowModeSeconds")
      .lean();
    if (!community) {
      return NextResponse.json(
        { error: "Sub-community not found." },
        { status: 404 }
      );
    }

    if (community.isChatLocked && !isModOrAdminSession(session)) {
      return NextResponse.json(
        { error: "Live chat is currently locked in this space." },
        { status: 403 }
      );
    }

    const effectiveSlowMode = Math.max(
      siteConfig.chatSlowModeSeconds || 0,
      community.slowModeSeconds || 0
    );
    if (effectiveSlowMode > 0 && !isModOrAdminSession(session)) {
      const lastMsg = await ChatMessage.findOne({
        communityId: community._id,
        authorId: session.user.id,
      })
        .sort({ createdAt: -1 })
        .select("createdAt")
        .lean();
      if (lastMsg) {
        const elapsedSec = (Date.now() - new Date(lastMsg.createdAt).getTime()) / 1000;
        if (elapsedSec < effectiveSlowMode) {
          const waitSec = Math.ceil(effectiveSlowMode - elapsedSec);
          return NextResponse.json(
            { error: `Slow mode active. Please wait ${waitSec}s before sending again.` },
            { status: 429 }
          );
        }
      }
    }

    if (!isAdminSession(session)) {
      const membership = await Membership.findOne({
        userId: session.user.id,
        communityId: community._id,
      })
        .select("_id")
        .lean();
      if (!membership) {
        return NextResponse.json(
          { error: "Join this space to send messages in its live room." },
          { status: 403 }
        );
      }
    }

    const modResult = await enforceModeration({
      userId: session.user.id,
      userEmail: session.user.email || "",
      texts: [content],
      targetType: "chat",
    });
    if (!modResult.allowed) {
      return NextResponse.json(
        { error: modResult.error },
        { status: modResult.status ?? 403 }
      );
    }
    const [cleanContent] = modResult.censoredTexts;

    const msg = await ChatMessage.create({
      communityId: community._id,
      authorId: session.user.id,
      content: cleanContent.slice(0, 2000),
      replyTo,
    });

    await Membership.updateOne(
      { userId: session.user.id, communityId: community._id },
      { $set: { lastReadAt: new Date() } }
    ).catch(() => {});

    const populated = await ChatMessage.findById(msg._id)
      .populate(
        "authorId",
        "name department batchYear role image emailVerified lastActiveAt"
      )
      .populate({
        path: "replyTo",
        select: "content isDeleted authorId",
        populate: { path: "authorId", select: "_id name" },
      })
      .lean();

    const replyDoc = populated?.replyTo as unknown as {
      _id?: mongoose.Types.ObjectId;
      content?: string;
      isDeleted?: boolean;
      authorId?: { _id?: mongoose.Types.ObjectId; name?: string };
    } | null;

    if (
      replyDoc?.authorId?._id &&
      replyDoc.authorId._id.toString() !== session.user.id
    ) {
      const recipientId = replyDoc.authorId._id.toString();
      const actorId = session.user.id;
      const actorName = session.user.name || "JMIT Student";
      const snippet = msg.content.slice(0, 120);
      const link = `/?space=${encodeURIComponent(slug)}&tab=chat`;
      after(async () => {
        await createNotification({
          recipientId,
          actorId,
          actorName,
          type: "chat_reply",
          title: `${actorName} replied in ::${slug}`,
          body: snippet,
          link,
        });
      });
    }

    const payload = {
      _id: msg._id.toString(),
      content: msg.content,
      replyTo: replyDoc?._id
        ? {
            _id: replyDoc._id.toString(),
            content: replyDoc.content || "",
            isDeleted: Boolean(replyDoc.isDeleted),
            author: { name: replyDoc.authorId?.name || "Student" },
          }
        : null,
      reactions: [],
      createdAt: msg.createdAt,
      author: (() => {
        const a = populated?.authorId as unknown as {
          _id?: mongoose.Types.ObjectId;
          name?: string;
          department?: string;
          batchYear?: string;
          role?: string;
          image?: string;
          emailVerified?: boolean;
          lastActiveAt?: Date;
        } | null;
        if (!a) return a;
        return {
          _id: a._id?.toString() ?? "",
          name: a.name ?? "JMIT Student",
          department: a.department,
          batchYear: a.batchYear,
          role: a.role,
          image: a.image,
          emailVerified: Boolean(a.emailVerified),
          isOnline: true,
        };
      })(),
    };

    const pusher = getPusherServer();
    if (pusher) {
      await pusher.trigger(`chat-${slug}`, "new-message", payload).catch(() => {
        // Non-fatal if Pusher is misconfigured
      });
    }

    return NextResponse.json({ message: payload }, { status: 201 });
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }
}
