import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IModerationConfig extends Document {
  key: string;
  enabled: boolean;
  action: "censor" | "block";
  strikesBeforeTimeout: number;
  timeoutMinutes: number;
  customWords: string[];
  allowedWords: string[];
  updatedBy?: string;
  updatedAt: Date;
}

const ModerationConfigSchema = new Schema<IModerationConfig>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    enabled: { type: Boolean, default: true },
    action: {
      type: String,
      enum: ["censor", "block"],
      default: "censor",
    },
    strikesBeforeTimeout: { type: Number, default: 2, min: 1, max: 10 },
    timeoutMinutes: { type: Number, default: 10, min: 1, max: 10080 },
    customWords: { type: [String], default: [] },
    allowedWords: { type: [String], default: [] },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export const ModerationConfig: Model<IModerationConfig> =
  mongoose.models.ModerationConfig ||
  mongoose.model<IModerationConfig>("ModerationConfig", ModerationConfigSchema);
