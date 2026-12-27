import mongoose, { Schema, type Document, type Model } from "mongoose";

export type AuditTargetType =
  | "user"
  | "post"
  | "comment"
  | "space"
  | "chat"
  | "emoji"
  | "config"
  | "report";

export interface IAuditLog extends Document {
  actorId: mongoose.Types.ObjectId;
  actorEmail: string;
  action: string;
  targetType: AuditTargetType;
  targetLabel: string;
  details?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorEmail: { type: String, required: true },
    action: { type: String, required: true },
    targetType: {
      type: String,
      enum: ["user", "post", "comment", "space", "chat", "emoji", "config", "report"],
      required: true,
    },
    targetLabel: { type: String, required: true },
    details: { type: String, default: "" },
  },
  { timestamps: true }
);

AuditLogSchema.index({ createdAt: -1 });

export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
