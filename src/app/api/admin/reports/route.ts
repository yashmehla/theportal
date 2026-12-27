import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isModOrAdminSession, logAdminAction } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getPusherServer } from "@/lib/pusher";
import { ChatMessage } from "@/models/ChatMessage";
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
        reportedUserId: r.reportedUserId.toString(),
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

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids
          .map((x: unknown) => String(x))
          .filter((x: string) => mongoose.isValidObjectId(x))
          .slice(0, 50)
      : [];
    const action = body.action as "resolve" | "dismiss" | "delete_message";

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "No reports selected." },
        { status: 400 }
      );
    }

    await connectDB();
    const objectIds = ids.map((id) => new mongoose.Types.ObjectId(id));
    const reports = await ChatReport.find({ _id: { $in: objectIds } }).lean();

    if (action === "delete_message") {
      const deletedByLabel = `${session.user.name || session.user.email} (Mod)`;
      const msgIds = reports.map((r) => r.messageId);
      await ChatMessage.updateMany(
        { _id: { $in: msgIds } },
        {
          $set: {
            content: "",
            isDeleted: true,
            deletedBy: deletedByLabel,
          },
        }
      );
      const pusher = getPusherServer();
      if (pusher) {
        await Promise.all(
          reports.map((r) =>
            pusher
              .trigger(`chat-${r.communitySlug}`, "delete-message", {
                messageId: r.messageId.toString(),
                deletedBy: deletedByLabel,
              })
              .catch(() => {})
          )
        );
      }
    }

    const nextStatus = action === "dismiss" ? "dismissed" : "resolved";
    await ChatReport.updateMany(
      { _id: { $in: objectIds } },
      { $set: { status: nextStatus, resolvedBy: session.user.email || "" } }
    );

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: `BULK_REPORT_${action.toUpperCase()}`,
      targetType: "report",
      targetLabel: `${reports.length} reports`,
    });

    return NextResponse.json({ ok: true, count: reports.length, status: nextStatus });
  } catch (err) {
    console.error("POST /api/admin/reports error:", err);
    return NextResponse.json(
      { error: "Failed to process bulk report action." },
      { status: 500 }
    );
  }
}
