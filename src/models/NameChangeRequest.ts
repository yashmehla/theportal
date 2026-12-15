import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface INameChangeRequest extends Document {
  userId: mongoose.Types.ObjectId;
  currentName: string;
  requestedName: string;
  reason?: string;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: mongoose.Types.ObjectId | null;
  reviewedByEmail?: string;
  reviewNote?: string;
  reviewedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NameChangeRequestSchema = new Schema<INameChangeRequest>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    currentName: { type: String, required: true, trim: true },
    requestedName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    reason: { type: String, default: "", trim: true, maxlength: 250 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedByEmail: { type: String, default: "" },
    reviewNote: { type: String, default: "", trim: true, maxlength: 250 },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NameChangeRequestSchema.index({ status: 1, createdAt: -1 });

export const NameChangeRequest: Model<INameChangeRequest> =
  mongoose.models.NameChangeRequest ||
  mongoose.model<INameChangeRequest>(
    "NameChangeRequest",
    NameChangeRequestSchema
  );
