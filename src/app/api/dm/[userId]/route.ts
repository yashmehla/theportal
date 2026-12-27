import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { enforceModeration } from "@/lib/moderation";
import { getPublicSiteConfig } from "@/lib/site-config";
import { getPusherServer } from "@/lib/pusher";
import { DirectMessage, getDmConversationKey } from "@/models/DirectMessage";
import { User } from "@/models/User";
import { isUserOnline } from "@/app/api/presence/route";

function serializeDm(
  m: {
    _id: mongoose.Types.ObjectId;
    content: string;
    isDeleted?: boolean;
    deletedBy?: string;
    isRead?: boolean;
    createdAt: Date;
    recipientId: mongoose.Types.ObjectId;
    senderId: unknown;
    replyTo?: unknown;
    reactions?: { key: string; userIds: mongoose.Types.ObjectId[] }[];
  },
  viewerId: string
) {
  const sender = m.senderId as {
    _id?: mongoose.Types.ObjectId;
    name?: string;
    department?: string;
    batchYear?: string;
    role?: string;
    image?: string;
    emailVerified?: boolean;
    lastActiveAt?: Date;
  } | null;

  const replyDoc = m.replyTo as {
    _id?: mongoose.Types.ObjectId;
    content?: string;
    isDeleted?: boolean;
    senderId?: { name?: string };
  } | null;

  return {
    _id: m._id.toString(),
    content: m.content,
    isDeleted: Boolean(m.isDeleted),
    deletedBy: m.deletedBy || undefined,
    isRead: Boolean(m.isRead),
    createdAt: m.createdAt.toISOString(),
    recipientId: m.recipientId.toString(),
    replyTo: replyDoc?._id
      ? {
          _id: replyDoc._id.toString(),
          content: replyDoc.content || "",
          isDeleted: Boolean(replyDoc.isDeleted),
          author: { name: replyDoc.senderId?.name || "JMIT Student" },
        }
      : null,
    reactions: (m.reactions ?? []).map((r) => ({
      key: r.key,
      count: r.userIds.length,
      reacted: viewerId
        ? r.userIds.some((uid) => uid.toString() === viewerId)
        : false,
    })),
    author: {
      _id: sender?._id?.toString() ?? "",
      name: sender?.name ?? "JMIT Student",
      department: sender?.department,
      batchYear: sender?.batchYear,
      role: sender?.role,
      image: sender?.image,
      emailVerified: Boolean(sender?.emailVerified),
      isOnline: isUserOnline(sender?.lastActiveAt),
    },
  };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const me = session.user.id;

  try {
    const { userId } = await context.params;
    if (!mongoose.isValidObjectId(userId) || userId === me) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await connectDB();
    const partnerDoc = await User.findById(userId)
      .select("name department batchYear role image emailVerified lastActiveAt")
      .lean();
    if (!partnerDoc) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const before = searchParams.get("before")?.trim() || "";
    const key = getDmConversationKey(me, userId);

    if (!before) {
      await DirectMessage.updateMany(
        {
          conversationKey: key,
          recipientId: new mongoose.Types.ObjectId(me),
          isRead: false,
        },
        { $set: { isRead: true } }
      );
    }

    const query: Record<string, unknown> = { conversationKey: key };
    if (before && mongoose.isValidObjectId(before)) {
      query._id = { $lt: new mongoose.Types.ObjectId(before) };
    }

    const PAGE_SIZE = 80;
    const rawMessages = await DirectMessage.find(query)
      .sort({ _id: -1 })
      .limit(PAGE_SIZE + 1)
      .populate("senderId", "name department batchYear role image emailVerified lastActiveAt")
      .populate({
        path: "replyTo",
        select: "content isDeleted senderId",
        populate: { path: "senderId", select: "name" },
      })
      .lean();

    const hasMore = rawMessages.length > PAGE_SIZE;
    const messages = rawMessages.slice(0, PAGE_SIZE);

    return NextResponse.json({
      hasMore,
      partner: {
        _id: partnerDoc._id.toString(),
        name: partnerDoc.name || "JMIT Student",
        department: partnerDoc.department,
        batchYear: partnerDoc.batchYear,
        role: partnerDoc.role,
        image: partnerDoc.image,
        emailVerified: Boolean(partnerDoc.emailVerified),
        isOnline: isUserOnline(partnerDoc.lastActiveAt),
      },
      messages: messages.reverse().map((m) => serializeDm(m, me)),
    });
  } catch (err) {
    console.error("GET /api/dm/[userId] error:", err);
    return NextResponse.json(
      { error: "Failed to load conversation." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const me = session.user.id;

  try {
    const { userId } = await context.params;
    if (!mongoose.isValidObjectId(userId) || userId === me) {
      return NextResponse.json(
        { error: "Invalid recipient." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const content = String(body.content ?? "").trim();
    const replyToRaw = body.replyTo ? String(body.replyTo).trim() : null;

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

    const partnerExists = await User.exists({ _id: userId });
    if (!partnerExists) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const modResult = await enforceModeration({
      userId: me,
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

    const key = getDmConversationKey(me, userId);
    const replyTo =
      replyToRaw && mongoose.isValidObjectId(replyToRaw)
        ? new mongoose.Types.ObjectId(replyToRaw)
        : null;

    const created = await DirectMessage.create({
      conversationKey: key,
      senderId: new mongoose.Types.ObjectId(me),
      recipientId: new mongoose.Types.ObjectId(userId),
      content: cleanContent.slice(0, 1500),
      replyTo,
    });

    const populated = await DirectMessage.findById(created._id)
      .populate("senderId", "name department batchYear role image emailVerified lastActiveAt")
      .populate({
        path: "replyTo",
        select: "content isDeleted senderId",
        populate: { path: "senderId", select: "name" },
      })
      .lean();

    if (!populated) {
      return NextResponse.json(
        { error: "Failed to send message." },
        { status: 500 }
      );
    }

    const payload = serializeDm(populated, me);

    const pusher = getPusherServer();
    if (pusher) {
      await pusher.trigger(`dm-${key}`, "new-dm", payload).catch(() => {});
      await pusher
        .trigger(`user-${userId}`, "dm-notification", {
          senderId: me,
          senderName: payload.author.name,
        })
        .catch(() => {});
    }

    return NextResponse.json({ message: payload }, { status: 201 });
  } catch (err) {
    console.error("POST /api/dm/[userId] error:", err);
    return NextResponse.json(
      { error: "Failed to send direct message." },
      { status: 500 }
    );
  }
}
