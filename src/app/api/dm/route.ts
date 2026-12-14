import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { DirectMessage } from "@/models/DirectMessage";
import { User } from "@/models/User";
import { isUserOnline } from "@/app/api/presence/route";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const me = session.user.id;

  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";

    const meObj = new mongoose.Types.ObjectId(me);

    const recentMessages = await DirectMessage.find({
      $or: [{ senderId: meObj }, { recipientId: meObj }],
    })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    const partnerIds = new Set<string>();
    const convMap = new Map<
      string,
      {
        partnerId: string;
        lastMessage: string;
        lastMessageFromMe: boolean;
        lastMessageAt: Date;
        unreadCount: number;
      }
    >();

    for (const m of recentMessages) {
      const sId = m.senderId.toString();
      const rId = m.recipientId.toString();
      const partnerId = sId === me ? rId : sId;
      partnerIds.add(partnerId);

      const existing = convMap.get(partnerId);
      const preview = m.isDeleted ? "Message deleted" : m.content;
      if (!existing) {
        convMap.set(partnerId, {
          partnerId,
          lastMessage: preview,
          lastMessageFromMe: sId === me,
          lastMessageAt: m.createdAt,
          unreadCount: rId === me && !m.isRead && !m.isDeleted ? 1 : 0,
        });
      } else if (rId === me && !m.isRead && !m.isDeleted) {
        existing.unreadCount += 1;
      }
    }

    const partners =
      partnerIds.size > 0
        ? await User.find({
            _id: {
              $in: Array.from(partnerIds).map(
                (id) => new mongoose.Types.ObjectId(id)
              ),
            },
          })
            .select("name department batchYear role image emailVerified lastActiveAt")
            .lean()
        : [];

    const partnerById = new Map(
      partners.map((u) => [
        u._id.toString(),
        {
          _id: u._id.toString(),
          name: u.name || "JMIT Student",
          department: u.department,
          batchYear: u.batchYear,
          role: u.role,
          image: u.image,
          emailVerified: Boolean(u.emailVerified),
          isOnline: isUserOnline(u.lastActiveAt),
        },
      ])
    );

    const conversations = Array.from(convMap.values())
      .map((c) => {
        const partner = partnerById.get(c.partnerId);
        if (!partner) return null;
        return {
          partner,
          lastMessage: c.lastMessage,
          lastMessageFromMe: c.lastMessageFromMe,
          lastMessageAt: c.lastMessageAt.toISOString(),
          unreadCount: c.unreadCount,
        };
      })
      .filter(Boolean);

    let users: {
      _id: string;
      name: string;
      department?: string;
      batchYear?: string;
      role?: string;
      emailVerified: boolean;
    }[] = [];

    if (q.length >= 1) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(safe, "i");
      const found = await User.find({
        _id: { $ne: meObj },
        $or: [{ name: regex }, { email: regex }, { department: regex }],
      })
        .select("name department batchYear role emailVerified lastActiveAt")
        .limit(12)
        .lean();

      users = found.map((u) => ({
        _id: u._id.toString(),
        name: u.name || "JMIT Student",
        department: u.department,
        batchYear: u.batchYear,
        role: u.role,
        emailVerified: Boolean(u.emailVerified),
        isOnline: isUserOnline(u.lastActiveAt),
      }));
    }

    return NextResponse.json({ conversations, users });
  } catch (err) {
    console.error("GET /api/dm error:", err);
    return NextResponse.json(
      { error: "Failed to load direct messages." },
      { status: 500 }
    );
  }
}
