import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Notification } from "@/models/Notification";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    await connectDB();
    const recipientId = new mongoose.Types.ObjectId(session.user.id);
    const { searchParams } = new URL(req.url);
    const markReadLink = searchParams.get("markReadLink");

    if (
      markReadLink &&
      markReadLink.startsWith("/") &&
      markReadLink.length <= 300
    ) {
      await Notification.updateMany(
        { recipientId, isRead: false, link: markReadLink },
        { $set: { isRead: true } }
      );
    }

    const [rows, unreadCount] = await Promise.all([
      Notification.find({ recipientId })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Notification.countDocuments({ recipientId, isRead: false }),
    ]);

    return NextResponse.json({
      notifications: rows.map((n) => ({
        _id: n._id.toString(),
        actorName: n.actorName,
        type: n.type,
        title: n.title,
        body: n.body,
        link: n.link,
        isRead: Boolean(n.isRead),
        createdAt: n.createdAt.toISOString(),
      })),
      unreadCount,
    });
  } catch (err) {
    console.error("GET /api/notifications error:", err);
    return NextResponse.json(
      { error: "Failed to load notifications." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    await connectDB();
    const recipientId = new mongoose.Types.ObjectId(session.user.id);

    if (body.all === true) {
      await Notification.updateMany(
        { recipientId, isRead: false },
        { $set: { isRead: true } }
      );
    } else if (
      typeof body.link === "string" &&
      body.link.startsWith("/") &&
      body.link.length <= 300
    ) {
      await Notification.updateMany(
        { recipientId, isRead: false, link: body.link },
        { $set: { isRead: true } }
      );
    } else if (typeof body.id === "string" && mongoose.isValidObjectId(body.id)) {
      await Notification.updateOne(
        { _id: new mongoose.Types.ObjectId(body.id), recipientId },
        { $set: { isRead: true } }
      );
    } else {
      return NextResponse.json(
        { error: "Invalid notification request." },
        { status: 400 }
      );
    }

    const unreadCount = await Notification.countDocuments({
      recipientId,
      isRead: false,
    });

    return NextResponse.json({ ok: true, unreadCount });
  } catch (err) {
    console.error("PATCH /api/notifications error:", err);
    return NextResponse.json(
      { error: "Failed to update notifications." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    await connectDB();
    const recipientId = new mongoose.Types.ObjectId(session.user.id);

    if (id && mongoose.isValidObjectId(id)) {
      await Notification.deleteOne({
        _id: new mongoose.Types.ObjectId(id),
        recipientId,
      });
    } else {
      await Notification.deleteMany({ recipientId });
    }

    const unreadCount = await Notification.countDocuments({
      recipientId,
      isRead: false,
    });

    return NextResponse.json({ ok: true, unreadCount });
  } catch (err) {
    console.error("DELETE /api/notifications error:", err);
    return NextResponse.json(
      { error: "Failed to clear notifications." },
      { status: 500 }
    );
  }
}
