import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { canManageUser, isModOrAdminSession, logAdminAction } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getPusherServer } from "@/lib/pusher";
import { ChatMessage } from "@/models/ChatMessage";
import { ChatReport } from "@/models/ChatReport";
import { Membership } from "@/models/Membership";
import { User } from "@/models/User";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const body = await req.json();
    const action = body.action as "resolve" | "dismiss" | "delete_message";
    const timeoutMinutes =
      typeof body.timeoutMinutes === "number" && body.timeoutMinutes > 0
        ? Math.min(10080, Math.floor(body.timeoutMinutes))
        : 0;

    await connectDB();
    const report = await ChatReport.findById(id);
    if (!report) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    const isGlobalMod = isModOrAdminSession(session);
    if (!isGlobalMod) {
      const modMembership = await Membership.findOne({
        userId: session.user.id,
        communityId: report.communityId,
        role: { $in: ["mod", "admin"] },
      })
        .select("_id")
        .lean();
      if (!modMembership) {
        return NextResponse.json({ error: "Access denied." }, { status: 403 });
      }
    }

    if (action === "delete_message") {
      const deletedByLabel = `${session.user.name || session.user.email} (Mod)`;
      await ChatMessage.updateOne(
        { _id: report.messageId },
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
        await pusher
          .trigger(`chat-${report.communitySlug}`, "delete-message", {
            messageId: report.messageId.toString(),
            deletedBy: deletedByLabel,
          })
          .catch(() => {});
      }

      report.status = "resolved";
    } else if (action === "dismiss") {
      report.status = "dismissed";
    } else {
      report.status = "resolved";
    }

    report.resolvedBy = session.user.email || "";
    await report.save();

    let timedOutLabel = "";
    if (timeoutMinutes > 0 && isGlobalMod) {
      const [targetUser, actorDb] = await Promise.all([
        User.findById(report.reportedUserId),
        User.findById(session.user.id)
          .select("role email isSuperAdmin")
          .lean(),
      ]);
      if (targetUser) {
        const perm = canManageUser({
          actorId: session.user.id,
          actorRole:
            actorDb?.role ?? (session.user as unknown as { role?: string }).role,
          actorEmail: actorDb?.email ?? (session.user.email || ""),
          actorIsSuperAdmin: Boolean(actorDb?.isSuperAdmin),
          targetId: targetUser._id.toString(),
          targetRole: targetUser.role,
          targetEmail: targetUser.email,
          targetIsSuperAdmin: Boolean(targetUser.isSuperAdmin),
        });
        if (perm.allowed) {
          targetUser.timeoutUntil = new Date(
            Date.now() + timeoutMinutes * 60000
          );
          await targetUser.save();
          timedOutLabel = `, timed out ${timeoutMinutes}m`;
        }
      }
    }

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action:
        action === "delete_message"
          ? "REPORT_DELETE_MESSAGE"
          : `REPORT_${report.status.toUpperCase()}`,
      targetType: "chat",
      targetLabel: `::${report.communitySlug}`,
      details: `${report.messageContent.slice(0, 50)}${timedOutLabel}`,
    });

    return NextResponse.json({
      report: {
        _id: report._id.toString(),
        status: report.status,
        resolvedBy: report.resolvedBy,
      },
    });
  } catch (err) {
    console.error("PATCH /api/admin/reports/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update report." },
      { status: 500 }
    );
  }
}
