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

    const grouped = await DirectMessage.aggregate<{
      _id: string;
      lastMessage: string;
      lastIsDeleted: boolean;
      lastSenderId: mongoose.Types.ObjectId;
      lastRecipientId: mongoose.Types.ObjectId;
      lastMessageAt: Date;
      unreadCount: number;
    }>([
      {
        $match: {
          $or: [{ senderId: meObj }, { recipientId: meObj }],
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$conversationKey",
          lastMessage: { $first: "$content" },
          lastIsDeleted: { $first: "$isDeleted" },
          lastSenderId: { $first: "$senderId" },
          lastRecipientId: { $first: "$recipientId" },
          lastMessageAt: { $first: "$createdAt" },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$recipientId", meObj] },
                    { $eq: ["$isRead", false] },
                    { $ne: ["$isDeleted", true] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { lastMessageAt: -1 } },
      { $limit: 50 },
    ]);

    const partnerObjectIds: mongoose.Types.ObjectId[] = [];
    const seenPartnerIds = new Set<string>();
    const convRows = grouped.map((g) => {
      const sId = g.lastSenderId.toString();
      const rId = g.lastRecipientId.toString();
      const partnerId = sId === me ? rId : sId;
      if (!seenPartnerIds.has(partnerId)) {
        seenPartnerIds.add(partnerId);
        partnerObjectIds.push(new mongoose.Types.ObjectId(partnerId));
      }
      return {
        partnerId,
        lastMessage: g.lastIsDeleted ? "Message deleted" : g.lastMessage,
        lastMessageFromMe: sId === me,
        lastMessageAt: g.lastMessageAt,
        unreadCount: g.unreadCount,
      };
    });

    const partners =
      partnerObjectIds.length > 0
        ? await User.find({ _id: { $in: partnerObjectIds } })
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

    const conversations = convRows
      .map((c) => {
        const partner = partnerById.get(c.partnerId);
        if (!partner) return null;
        return {
          partner,
          lastMessage: c.lastMessage,
          lastMessageFromMe: c.lastMessageFromMe,
          lastMessageAt: new Date(c.lastMessageAt).toISOString(),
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
      isOnline: boolean;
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
