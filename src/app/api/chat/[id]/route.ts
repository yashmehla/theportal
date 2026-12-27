import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import {
  getRoleRank,
  isModOrAdminSession,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getPusherServer } from "@/lib/pusher";
import { ChatMessage } from "@/models/ChatMessage";
import { Community } from "@/models/Community";
import { User } from "@/models/User";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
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

    await connectDB();
    const msg = await ChatMessage.findById(id);
    if (!msg) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    const isOwner = msg.authorId.toString() === session.user.id;
    const isAdmin = isModOrAdminSession(session);
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (!isOwner) {
      const [msgAuthor, actorDb] = await Promise.all([
        User.findById(msg.authorId).select("email role isSuperAdmin").lean(),
        User.findById(session.user.id)
          .select("email role isSuperAdmin")
          .lean(),
      ]);
      if (msgAuthor) {
        const actorRank = getRoleRank(
          actorDb?.role ?? (session.user as unknown as { role?: string }).role,
          actorDb?.email ?? session.user.email,
          Boolean(actorDb?.isSuperAdmin)
        );
        const authorRank = getRoleRank(
          msgAuthor.role,
          msgAuthor.email,
          Boolean(msgAuthor.isSuperAdmin)
        );
        if (actorRank < authorRank) {
          return NextResponse.json(
            { error: "Cannot delete messages from a higher-ranked staff member." },
            { status: 403 }
          );
        }
      }
    }

    const community = await Community.findById(msg.communityId)
      .select("slug")
      .lean();

    const originalSnippet = msg.content.slice(0, 60);
    const deletedByLabel =
      isAdmin && !isOwner
        ? `${session.user.name || session.user.email} (Admin)`
        : session.user.name || session.user.email || "User";

    msg.content = "";
    msg.isDeleted = true;
    msg.deletedBy = deletedByLabel;
    await msg.save();

    if (!isOwner && isAdmin) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail: session.user.email || "",
        action: "DELETE_CHAT_MESSAGE",
        targetType: "chat",
        targetLabel: community?.slug ? `::${community.slug}` : "chat",
        details: `by admin: ${originalSnippet}`,
      });
    }

    const pusher = getPusherServer();
    if (pusher && community?.slug) {
      await pusher
        .trigger(`chat-${community.slug}`, "delete-message", {
          messageId: id,
          deletedBy: deletedByLabel,
        })
        .catch(() => {});
    }

    return NextResponse.json({
      deleted: true,
      messageId: id,
      deletedBy: deletedByLabel,
    });
  } catch (err) {
    console.error("DELETE /api/chat/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete message." },
      { status: 500 }
    );
  }
}
