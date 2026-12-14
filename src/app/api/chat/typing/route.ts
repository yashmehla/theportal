import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getPusherServer } from "@/lib/pusher";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const pusher = getPusherServer();
  if (!pusher) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const slug = typeof body?.communitySlug === "string" ? body.communitySlug.trim() : "";
    if (!slug) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    await pusher
      .trigger(`chat-${slug}`, "typing", {
        userId: session.user.id,
        name: session.user.name || "Someone",
      })
      .catch(() => {});

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
