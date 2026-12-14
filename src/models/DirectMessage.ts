import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IDirectMessage extends Document {
  conversationKey: string;
  senderId: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  content: string;
  replyTo?: mongoose.Types.ObjectId | null;
  reactions: { key: string; userIds: mongoose.Types.ObjectId[] }[];
  isRead: boolean;
  isDeleted: boolean;
  deletedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DirectMessageSchema = new Schema<IDirectMessage>(
  {
    conversationKey: { type: String, required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, default: "", maxlength: 1500 },
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: "DirectMessage",
      default: null,
    },
    reactions: {
      type: [
        {
          key: { type: String, required: true },
          userIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
        },
      ],
      default: [],
    },
    isRead: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: String },
  },
  { timestamps: true }
);

DirectMessageSchema.index({ conversationKey: 1, createdAt: -1 });
DirectMessageSchema.index({ recipientId: 1, isRead: 1 });

export function getDmConversationKey(userA: string, userB: string): string {
  return [userA, userB].sort().join("_");
}

export const DirectMessage: Model<IDirectMessage> =
  mongoose.models.DirectMessage ||
  mongoose.model<IDirectMessage>("DirectMessage", DirectMessageSchema);
