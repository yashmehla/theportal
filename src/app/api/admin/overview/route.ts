import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isModOrAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getAllowedEmailDomain } from "@/lib/domain";
import { isResendConfigured } from "@/lib/email";
import { DEFAULT_BAD_WORDS } from "@/lib/moderation";
import { getPusherServer } from "@/lib/pusher";
import { getPublicSiteConfig } from "@/lib/site-config";
import { AuditLog } from "@/models/AuditLog";
import { ChatMessage } from "@/models/ChatMessage";
import { ChatReport } from "@/models/ChatReport";
import { Comment } from "@/models/Comment";
import { Community } from "@/models/Community";
import { CustomEmoji } from "@/models/CustomEmoji";
import { DirectMessage } from "@/models/DirectMessage";
import { Membership } from "@/models/Membership";
import { NameChangeRequest } from "@/models/NameChangeRequest";
import { Post } from "@/models/Post";
import { User } from "@/models/User";
import { ONLINE_WINDOW_MS } from "@/app/api/presence/route";

function buildLast14DayKeys(): { date: string; label: string }[] {
  const out: { date: string; label: string }[] = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)
    );
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    out.push({ date: iso, label });
  }
  return out;
}

function toDailyMap(rows: { _id: string; count: number }[]): Map<string, number> {
  return new Map(rows.map((r) => [r._id, r.count]));
}

const dailyPipeline = (since: Date): mongoose.PipelineStage[] => [
  { $match: { createdAt: { $gte: since } } },
  {
    $group: {
      _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
      count: { $sum: 1 },
    },
  },
];

export async function GET() {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const pingStart = Date.now();
    await connectDB();
    const db = mongoose.connection.db;
    if (db) {
      await db.admin().ping();
    }
    const dbLatencyMs = Date.now() - pingStart;

    const now = new Date();
    const onlineCutoff = new Date(now.getTime() - ONLINE_WINDOW_MS);
    const since14 = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 13)
    );
    const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      usersCount,
      verifiedUsersCount,
      onlineUsersCount,
      bannedUsersCount,
      timedOutUsersCount,
      communitiesCount,
      postsCount,
      commentsCount,
      chatMessagesCount,
      dmsCount,
      emojisCount,
      openReportsCount,
      pendingNameRequestsCount,
      newUsers24h,
      newPosts24h,
      newChats24h,
      communities,
      modMemberships,
      dailyUsers,
      dailyPosts,
      dailyComments,
      dailyChats,
      departmentAgg,
      batchAgg,
      postCountByComm,
      chatCountByComm,
      recentAudit,
      siteConfig,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ emailVerified: true }),
      User.countDocuments({ lastActiveAt: { $gte: onlineCutoff } }),
      User.countDocuments({ isBanned: true }),
      User.countDocuments({ timeoutUntil: { $gt: now } }),
      Community.countDocuments(),
      Post.countDocuments(),
      Comment.countDocuments(),
      ChatMessage.countDocuments({ isDeleted: { $ne: true } }),
      DirectMessage.countDocuments({ isDeleted: { $ne: true } }),
      CustomEmoji.countDocuments(),
      ChatReport.countDocuments({ status: "open" }),
      NameChangeRequest.countDocuments({ status: "pending" }),
      User.countDocuments({ createdAt: { $gte: since24h } }),
      Post.countDocuments({ createdAt: { $gte: since24h } }),
      ChatMessage.countDocuments({
        createdAt: { $gte: since24h },
        isDeleted: { $ne: true },
      }),
      Community.find().sort({ type: 1, name: 1 }).lean(),
      Membership.find({ role: { $in: ["mod", "admin"] } })
        .populate("userId", "name email role")
        .lean(),
      User.aggregate<{ _id: string; count: number }>(dailyPipeline(since14)),
      Post.aggregate<{ _id: string; count: number }>(dailyPipeline(since14)),
      Comment.aggregate<{ _id: string; count: number }>(dailyPipeline(since14)),
      ChatMessage.aggregate<{ _id: string; count: number }>(dailyPipeline(since14)),
      User.aggregate<{ _id: string; count: number }>([
        { $group: { _id: { $ifNull: ["$department", "General"] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      User.aggregate<{ _id: string; count: number }>([
        { $group: { _id: { $ifNull: ["$batchYear", "Unknown"] }, count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
        { $limit: 10 },
      ]),
      Post.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $group: { _id: "$communityId", count: { $sum: 1 } } },
      ]),
      ChatMessage.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: { isDeleted: { $ne: true } } },
        { $group: { _id: "$communityId", count: { $sum: 1 } } },
      ]),
      AuditLog.find().sort({ createdAt: -1 }).limit(12).lean(),
      getPublicSiteConfig(),
    ]);

    const dailyUsersMap = toDailyMap(dailyUsers);
    const dailyPostsMap = toDailyMap(dailyPosts);
    const dailyCommentsMap = toDailyMap(dailyComments);
    const dailyChatsMap = toDailyMap(dailyChats);
    const dayKeys = buildLast14DayKeys();
    const dailySeries = dayKeys.map(({ date, label }) => ({
      date,
      label,
      users: dailyUsersMap.get(date) ?? 0,
      posts: dailyPostsMap.get(date) ?? 0,
      comments: dailyCommentsMap.get(date) ?? 0,
      chats: dailyChatsMap.get(date) ?? 0,
    }));

    const postsMap = new Map(
      postCountByComm.filter((r) => r._id).map((r) => [r._id.toString(), r.count])
    );
    const chatsMap = new Map(
      chatCountByComm.filter((r) => r._id).map((r) => [r._id.toString(), r.count])
    );
    const modsByComm = new Map<
      string,
      { userId: string; name: string; email: string; role: string }[]
    >();
    for (const m of modMemberships) {
      const commKey = m.communityId.toString();
      const u = m.userId as unknown as {
        _id?: mongoose.Types.ObjectId;
        name?: string;
        email?: string;
        role?: string;
      } | null;
      if (!u?._id) continue;
      const list = modsByComm.get(commKey) ?? [];
      list.push({
        userId: u._id.toString(),
        name: u.name || "Unknown",
        email: u.email || "",
        role: m.role,
      });
      modsByComm.set(commKey, list);
    }

    const serializedCommunities = communities.map((c) => {
      const cid = c._id.toString();
      return {
        _id: cid,
        slug: c.slug,
        name: c.name,
        description: c.description,
        type: c.type,
        icon: c.icon,
        flairs: c.flairs,
        memberCount: c.memberCount,
        isChatLocked: Boolean(c.isChatLocked),
        isPostLocked: Boolean(c.isPostLocked),
        slowModeSeconds: Number(c.slowModeSeconds || 0),
        postsCount: postsMap.get(cid) ?? 0,
        chatsCount: chatsMap.get(cid) ?? 0,
        channelMods: modsByComm.get(cid) ?? [],
      };
    });

    const topSpaces = [...serializedCommunities]
      .sort(
        (a, b) =>
          b.postsCount + b.chatsCount + b.memberCount -
          (a.postsCount + a.chatsCount + a.memberCount)
      )
      .slice(0, 6);

    return NextResponse.json({
      stats: {
        usersCount,
        verifiedUsersCount,
        onlineUsersCount,
        bannedUsersCount,
        timedOutUsersCount,
        communitiesCount,
        postsCount,
        commentsCount,
        chatMessagesCount,
        dmsCount,
        emojisCount,
        openReportsCount,
        pendingNameRequestsCount,
        newUsers24h,
        newPosts24h,
        newChats24h,
        defaultWordListCount: DEFAULT_BAD_WORDS.length,
      },
      dailySeries,
      departments: departmentAgg.map((d) => ({
        name: d._id || "General",
        count: d.count,
      })),
      batches: batchAgg.map((b) => ({
        year: b._id || "Unknown",
        count: b.count,
      })),
      topSpaces,
      communities: serializedCommunities,
      recentAudit: recentAudit.map((l) => ({
        _id: l._id.toString(),
        actorEmail: l.actorEmail,
        action: l.action,
        targetType: l.targetType,
        targetLabel: l.targetLabel,
        details: l.details || "",
        createdAt: l.createdAt,
      })),
      siteConfig,
      health: {
        dbStatus: mongoose.connection.readyState === 1 ? "connected" : "degraded",
        dbLatencyMs,
        pusherConfigured: Boolean(getPusherServer()),
        resendConfigured: isResendConfigured(),
        googleConfigured: Boolean(
          process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
        ),
        allowedDomain: getAllowedEmailDomain(),
        nodeEnv: process.env.NODE_ENV || "production",
        serverTime: now.toISOString(),
      },
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin overview." },
      { status: 500 }
    );
  }
}
