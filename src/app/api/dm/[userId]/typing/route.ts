import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { getPusherServer } from "@/lib/pusher";
import { getDmConversationKey } from "@/models/DirectMessage";

export async function POST(
  _req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const pusher = getPusherServer();
  if (!pusher) {
    return NextResponse.json({ ok: true });
  }

  try {
    const { userId } = await context.params;
    if (!mongoose.isValidObjectId(userId) || userId === session.user.id) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const key = getDmConversationKey(session.user.id, userId);
    await pusher
      .trigger(`dm-${key}`, "typing", {
        userId: session.user.id,
        name: session.user.name || "Someone",
      })
      .catch(() => {});

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
