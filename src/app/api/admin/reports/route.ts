import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isModOrAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { ChatReport } from "@/models/ChatReport";
import { Membership } from "@/models/Membership";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    await connectDB();
    const isGlobalMod = isModOrAdminSession(session);

    const filter: Record<string, unknown> = {};
    if (!isGlobalMod) {
      const channelMods = await Membership.find({
        userId: session.user.id,
        role: { $in: ["mod", "admin"] },
      })
        .select("communityId")
        .lean();

      if (channelMods.length === 0) {
        return NextResponse.json({ error: "Access denied." }, { status: 403 });
      }
      filter.communityId = { $in: channelMods.map((m) => m.communityId) };
    }

    const reports = await ChatReport.find(filter)
      .sort({ status: 1, createdAt: -1 })
      .limit(100)
      .lean();

    return NextResponse.json({
      reports: reports.map((r) => ({
        _id: r._id.toString(),
        messageId: r.messageId.toString(),
        communitySlug: r.communitySlug,
        reporterEmail: r.reporterEmail,
        reportedUserName: r.reportedUserName,
        messageContent: r.messageContent,
        reason: r.reason,
        status: r.status,
        resolvedBy: r.resolvedBy,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/reports error:", err);
    return NextResponse.json(
      { error: "Failed to load reports." },
      { status: 500 }
    );
  }
}
