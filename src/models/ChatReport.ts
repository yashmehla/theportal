import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IChatReport extends Document {
  messageId: mongoose.Types.ObjectId;
  communityId: mongoose.Types.ObjectId;
  communitySlug: string;
  reporterId: mongoose.Types.ObjectId;
  reporterEmail: string;
  reportedUserId: mongoose.Types.ObjectId;
  reportedUserName: string;
  messageContent: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  resolvedBy?: string;
  createdAt: Date;
}

const ChatReportSchema = new Schema<IChatReport>(
  {
    messageId: {
      type: Schema.Types.ObjectId,
      ref: "ChatMessage",
      required: true,
      index: true,
    },
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      required: true,
      index: true,
    },
    communitySlug: { type: String, required: true },
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reporterEmail: { type: String, required: true },
    reportedUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reportedUserName: { type: String, required: true },
    messageContent: { type: String, required: true },
    reason: { type: String, default: "Inappropriate message", maxlength: 300 },
    status: {
      type: String,
      enum: ["open", "resolved", "dismissed"],
      default: "open",
      index: true,
    },
    resolvedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

ChatReportSchema.index({ createdAt: -1 });

export const ChatReport: Model<IChatReport> =
  mongoose.models.ChatReport ||
  mongoose.model<IChatReport>("ChatReport", ChatReportSchema);
