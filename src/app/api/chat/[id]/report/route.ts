import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { logAdminAction } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { ChatMessage } from "@/models/ChatMessage";
import { ChatReport } from "@/models/ChatReport";
import { Community } from "@/models/Community";
import { User } from "@/models/User";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const reason =
      String(body.reason ?? "Inappropriate message").trim().slice(0, 300) ||
      "Inappropriate message";

    await connectDB();
    const msg = await ChatMessage.findById(id);
    if (!msg || msg.isDeleted) {
      return NextResponse.json(
        { error: "Message not found or already deleted." },
        { status: 404 }
      );
    }

    const existing = await ChatReport.findOne({
      messageId: msg._id,
      reporterId: session.user.id,
      status: "open",
    });
    if (existing) {
      return NextResponse.json(
        { error: "You have already reported this message." },
        { status: 409 }
      );
    }

    const [community, reportedUser] = await Promise.all([
      Community.findById(msg.communityId).select("slug").lean(),
      User.findById(msg.authorId).select("name").lean(),
    ]);

    await ChatReport.create({
      messageId: msg._id,
      communityId: msg.communityId,
      communitySlug: community?.slug || "general",
      reporterId: session.user.id,
      reporterEmail: session.user.email || "",
      reportedUserId: msg.authorId,
      reportedUserName: reportedUser?.name || "Student",
      messageContent: msg.content,
      reason,
      status: "open",
    });

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: "REPORT_CHAT_MESSAGE",
      targetType: "chat",
      targetLabel: community?.slug ? `::${community.slug}` : "chat",
      details: `${reason} | "${msg.content.slice(0, 50)}"`,
    });

    return NextResponse.json({ reported: true }, { status: 201 });
  } catch (err) {
    console.error("POST /api/chat/[id]/report error:", err);
    return NextResponse.json(
      { error: "Failed to report message." },
      { status: 500 }
    );
  }
}
