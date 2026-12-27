import mongoose, { Schema, type Document, type Model } from "mongoose";

export type NotificationType =
  | "post_comment"
  | "comment_reply"
  | "chat_reply"
  | "name_review";

export interface INotification extends Document {
  recipientId: mongoose.Types.ObjectId;
  actorId?: mongoose.Types.ObjectId | null;
  actorName: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorName: { type: String, default: "System", trim: true },
    type: {
      type: String,
      enum: ["post_comment", "comment_reply", "chat_reply", "name_review"],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, default: "", trim: true, maxlength: 240 },
    link: { type: String, default: "/", trim: true, maxlength: 300 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

NotificationSchema.index({ recipientId: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, link: 1, isRead: 1 });
NotificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 60 }
);

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
