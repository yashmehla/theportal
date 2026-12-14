import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICustomEmoji extends Document {
  name: string;
  imageUrl: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CustomEmojiSchema = new Schema<ICustomEmoji>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9_]{2,24}$/,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

export const CustomEmoji: Model<ICustomEmoji> =
  mongoose.models.CustomEmoji ||
  mongoose.model<ICustomEmoji>("CustomEmoji", CustomEmojiSchema);
