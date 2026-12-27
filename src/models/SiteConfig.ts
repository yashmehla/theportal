import mongoose, { Schema, type Document, type Model } from "mongoose";

export type AnnouncementType = "info" | "success" | "warning" | "urgent";

export interface ISiteConfig extends Document {
  key: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementType: AnnouncementType;
  announcementLink: string;
  readOnlyMode: boolean;
  readOnlyMessage: string;
  registrationLocked: boolean;
  chatSlowModeSeconds: number;
  updatedBy?: string;
  updatedAt: Date;
}

const SiteConfigSchema = new Schema<ISiteConfig>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    announcementEnabled: { type: Boolean, default: false },
    announcementText: { type: String, default: "", trim: true, maxlength: 280 },
    announcementType: {
      type: String,
      enum: ["info", "success", "warning", "urgent"],
      default: "info",
    },
    announcementLink: { type: String, default: "", trim: true, maxlength: 500 },
    readOnlyMode: { type: Boolean, default: false },
    readOnlyMessage: {
      type: String,
      default: "The Portal is temporarily in read-only mode for maintenance.",
      trim: true,
      maxlength: 280,
    },
    registrationLocked: { type: Boolean, default: false },
    chatSlowModeSeconds: { type: Number, default: 0, min: 0, max: 120 },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export const SiteConfig: Model<ISiteConfig> =
  mongoose.models.SiteConfig ||
  mongoose.model<ISiteConfig>("SiteConfig", SiteConfigSchema);
