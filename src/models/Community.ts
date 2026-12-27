import mongoose, { Schema, type Document, type Model } from "mongoose";

export type CommunityType = "college" | "department" | "year" | "club";

export interface ICommunity extends Document {
  slug: string;
  name: string;
  description: string;
  type: CommunityType;
  icon: string;
  flairs: string[];
  memberCount: number;
  isPrivate: boolean;
  isChatLocked?: boolean;
  isPostLocked?: boolean;
  slowModeSeconds?: number;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CommunitySchema = new Schema<ICommunity>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["college", "department", "year", "club"],
      required: true,
      index: true,
    },
    icon: { type: String, default: "#" },
    flairs: {
      type: [String],
      default: ["Discussion", "Question", "Resource", "Showcase"],
    },
    memberCount: { type: Number, default: 0 },
    isPrivate: { type: Boolean, default: false },
    isChatLocked: { type: Boolean, default: false },
    isPostLocked: { type: Boolean, default: false },
    slowModeSeconds: { type: Number, default: 0, min: 0, max: 120 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Community: Model<ICommunity> =
  mongoose.models.Community ||
  mongoose.model<ICommunity>("Community", CommunitySchema);
