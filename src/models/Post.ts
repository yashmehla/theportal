import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPost extends Document {
  communityId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  title: string;
  content: string;
  flair: string;
  mediaUrl?: string;
  score: number;
  commentsCount: number;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PostSchema = new Schema<IPost>(
  {
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, trim: true, maxlength: 15000 },
    flair: { type: String, default: "Discussion", trim: true },
    mediaUrl: { type: String, trim: true },
    score: { type: Number, default: 1, index: true },
    commentsCount: { type: Number, default: 0 },
    isPinned: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

PostSchema.index({ communityId: 1, createdAt: -1 });
PostSchema.index({ score: -1, createdAt: -1 });
PostSchema.index({ isPinned: -1, createdAt: -1 });
PostSchema.index({ isPinned: -1, score: -1, createdAt: -1 });
PostSchema.index({ flair: 1, createdAt: -1 });

export const Post: Model<IPost> =
  mongoose.models.Post || mongoose.model<IPost>("Post", PostSchema);
