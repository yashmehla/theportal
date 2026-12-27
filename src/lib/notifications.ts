import mongoose from "mongoose";
import { getPusherServer } from "@/lib/pusher";
import { Notification, type NotificationType } from "@/models/Notification";

export async function createNotification(params: {
  recipientId: string;
  actorId?: string | null;
  actorName: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
}): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(params.recipientId)) return;
    if (params.actorId && params.actorId === params.recipientId) return;

    const doc = await Notification.create({
      recipientId: new mongoose.Types.ObjectId(params.recipientId),
      actorId:
        params.actorId && mongoose.isValidObjectId(params.actorId)
          ? new mongoose.Types.ObjectId(params.actorId)
          : null,
      actorName: params.actorName.trim() || "JMIT Student",
      type: params.type,
      title: params.title.trim().slice(0, 180),
      body: (params.body ?? "").trim().slice(0, 240),
      link: (params.link ?? "/").trim().slice(0, 300),
    });

    const pusher = getPusherServer();
    if (pusher) {
      await pusher
        .trigger(`user-${params.recipientId}`, "new-notification", {
          notification: {
            _id: doc._id.toString(),
            actorName: doc.actorName,
            type: doc.type,
            title: doc.title,
            body: doc.body,
            link: doc.link,
            isRead: false,
            createdAt: doc.createdAt.toISOString(),
          },
        })
        .catch(() => {});
    }
  } catch {
    // Non-fatal: notification errors must never block primary mutations
  }
}
