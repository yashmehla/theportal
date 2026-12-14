import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { getPusherServer } from "@/lib/pusher";
import { DirectMessage } from "@/models/DirectMessage";
import { CustomEmoji } from "@/models/CustomEmoji";

const ALLOWED_REACTIONS = new Set([
  "like",
  "heart",
  "fire",
  "laugh",
  "check",
  "celebrate",
  "wow",
  "clap",
  "hundred",
]);
const CUSTOM_KEY_RE = /^custom:([a-z0-9_]{2,24})$/;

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
  const userId = session.user.id;

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const key = String(body.key ?? "").trim();
    const customMatch = CUSTOM_KEY_RE.exec(key);
    if (!ALLOWED_REACTIONS.has(key) && !customMatch) {
      return NextResponse.json(
        { error: "Unsupported reaction." },
        { status: 400 }
      );
    }

    await connectDB();
    if (customMatch) {
      const emojiExists = await CustomEmoji.exists({ name: customMatch[1] });
      if (!emojiExists) {
        return NextResponse.json(
          { error: "Custom emoji not found." },
          { status: 404 }
        );
      }
    }

    const msg = await DirectMessage.findById(id);
    if (!msg || msg.isDeleted) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    const isParticipant =
      msg.senderId.toString() === userId ||
      msg.recipientId.toString() === userId;
    if (!isParticipant) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const uid = new mongoose.Types.ObjectId(userId);
    const existing = msg.reactions.find((r) => r.key === key);

    if (!existing) {
      msg.reactions.push({ key, userIds: [uid] });
    } else {
      const idx = existing.userIds.findIndex((u) => u.toString() === userId);
      if (idx >= 0) {
        existing.userIds.splice(idx, 1);
      } else {
        existing.userIds.push(uid);
      }
      msg.reactions = msg.reactions.filter((r) => r.userIds.length > 0);
    }

    await msg.save();

    const reactionsSummary = msg.reactions.map((r) => ({
      key: r.key,
      count: r.userIds.length,
      userIds: r.userIds.map((u) => u.toString()),
    }));

    const pusher = getPusherServer();
    if (pusher) {
      await pusher
        .trigger(`dm-${msg.conversationKey}`, "react-dm", {
          messageId: id,
          reactions: reactionsSummary,
        })
        .catch(() => {});
    }

    return NextResponse.json({
      reactions: reactionsSummary.map((r) => ({
        key: r.key,
        count: r.count,
        reacted: r.userIds.includes(userId),
      })),
    });
  } catch (err) {
    console.error("POST /api/dm/message/[id]/react error:", err);
    return NextResponse.json(
      { error: "Failed to react to message." },
      { status: 500 }
    );
  }
}
