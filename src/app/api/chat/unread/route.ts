import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ChatMessage } from "@/models/ChatMessage";
import { Community } from "@/models/Community";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ counts: {} });
  }
  const me = session.user.id;

  try {
    const body = await req.json().catch(() => ({}));
    const lastRead: Record<string, string> =
      body && typeof body.lastRead === "object" && body.lastRead !== null
        ? body.lastRead
        : {};
    const slugs: string[] = Array.isArray(body?.slugs)
      ? body.slugs.filter((s: unknown) => typeof s === "string").slice(0, 50)
      : [];

    if (slugs.length === 0) {
      return NextResponse.json({ counts: {} });
    }

    await connectDB();
    const communities = await Community.find({ slug: { $in: slugs } })
      .select("_id slug")
      .lean();

    const meObj = new mongoose.Types.ObjectId(me);
    const defaultSince = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const counts: Record<string, number> = {};
    await Promise.all(
      communities.map(async (c) => {
        const raw = lastRead[c.slug];
        const parsed = raw ? new Date(raw) : null;
        const since =
          parsed && !Number.isNaN(parsed.getTime()) ? parsed : defaultSince;

        const count = await ChatMessage.countDocuments({
          communityId: c._id,
          isDeleted: { $ne: true },
          authorId: { $ne: meObj },
          createdAt: { $gt: since },
        });
        if (count > 0) {
          counts[c.slug] = count;
        }
      })
    );

    return NextResponse.json({ counts });
  } catch (err) {
    console.error("POST /api/chat/unread error:", err);
    return NextResponse.json({ counts: {} });
  }
}
