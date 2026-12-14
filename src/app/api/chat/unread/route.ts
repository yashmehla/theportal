import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ChatMessage } from "@/models/ChatMessage";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ counts: {} });
  }
  const me = session.user.id;

  try {
    const body = await req.json().catch(() => ({}));
    const markReadSlug =
      typeof body?.markReadSlug === "string" ? body.markReadSlug.trim() : "";

    await connectDB();
    const meObj = new mongoose.Types.ObjectId(me);
    const now = new Date();

    if (markReadSlug) {
      const targetComm = await Community.findOne({ slug: markReadSlug })
        .select("_id")
        .lean();
      if (targetComm) {
        await Membership.updateOne(
          { userId: meObj, communityId: targetComm._id },
          { $set: { lastReadAt: now } }
        );
      }
      if (!Array.isArray(body?.slugs)) {
        return NextResponse.json({ ok: true });
      }
    }

    const memberships = await Membership.find({ userId: meObj })
      .select("communityId lastReadAt")
      .lean();

    if (memberships.length === 0) {
      return NextResponse.json({ counts: {} });
    }

    const commIds = memberships.map((m) => m.communityId);
    const communities = await Community.find({ _id: { $in: commIds } })
      .select("_id slug")
      .lean();

    const slugByCommId = new Map(
      communities.map((c) => [c._id.toString(), c.slug])
    );

    const missingLastReadIds: mongoose.Types.ObjectId[] = [];
    const counts: Record<string, number> = {};

    await Promise.all(
      memberships.map(async (m) => {
        const slug = slugByCommId.get(m.communityId.toString());
        if (!slug) return;
        if (markReadSlug && slug === markReadSlug) return;

        if (!m.lastReadAt) {
          missingLastReadIds.push(m.communityId);
          return;
        }

        const count = await ChatMessage.countDocuments({
          communityId: m.communityId,
          isDeleted: { $ne: true },
          authorId: { $ne: meObj },
          createdAt: { $gt: m.lastReadAt },
        });
        if (count > 0) {
          counts[slug] = count;
        }
      })
    );

    if (missingLastReadIds.length > 0) {
      await Membership.updateMany(
        { userId: meObj, communityId: { $in: missingLastReadIds } },
        { $set: { lastReadAt: now } }
      ).catch(() => {});
    }

    return NextResponse.json({ counts });
  } catch (err) {
    console.error("POST /api/chat/unread error:", err);
    return NextResponse.json({ counts: {} });
  }
}
