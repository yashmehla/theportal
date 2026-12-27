import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IChatReaction {
  key: string;
  userIds: mongoose.Types.ObjectId[];
}

export interface IChatMessage extends Document {
  communityId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  content: string;
  isDeleted?: boolean;
  deletedBy?: string;
  reactions: IChatReaction[];
  replyTo?: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const ChatReactionSchema = new Schema<IChatReaction>(
  {
    key: { type: String, required: true },
    userIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { _id: false }
);

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      required: true,
      index: true,
    },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, trim: true, maxlength: 2000, default: "" },
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: String, default: "" },
    reactions: { type: [ChatReactionSchema], default: [] },
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: "ChatMessage",
      default: null,
    },
  },
  { timestamps: true }
);

ChatMessageSchema.index({ communityId: 1, createdAt: -1 });
ChatMessageSchema.index({ authorId: 1, createdAt: -1 });
ChatMessageSchema.index({ communityId: 1, _id: -1 });

export const ChatMessage: Model<IChatMessage> =
  mongoose.models.ChatMessage ||
  mongoose.model<IChatMessage>("ChatMessage", ChatMessageSchema);
