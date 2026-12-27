import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getPusherServer } from "@/lib/pusher";
import { DirectMessage } from "@/models/DirectMessage";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const me = session.user.id;

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    await connectDB();
    const msg = await DirectMessage.findById(id);
    if (!msg) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    const isOwner = msg.senderId.toString() === me;
    const isAdmin = isAdminSession(session);
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const deletedBy =
      !isOwner && isAdmin
        ? `${session.user.name || session.user.email || "Admin"} (Admin)`
        : session.user.name || "User";
    msg.isDeleted = true;
    msg.deletedBy = deletedBy;
    msg.content = "";
    await msg.save();

    const pusher = getPusherServer();
    if (pusher) {
      await pusher
        .trigger(`dm-${msg.conversationKey}`, "delete-dm", {
          messageId: id,
          deletedBy,
        })
        .catch(() => {});
    }

    return NextResponse.json({ deleted: true, messageId: id, deletedBy });
  } catch (err) {
    console.error("DELETE /api/dm/message/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete message." },
      { status: 500 }
    );
  }
}
