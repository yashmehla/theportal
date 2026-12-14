import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IMembership extends Document {
  userId: mongoose.Types.ObjectId;
  communityId: mongoose.Types.ObjectId;
  role: "member" | "mod" | "admin";
  lastReadAt?: Date;
  createdAt: Date;
}

const MembershipSchema = new Schema<IMembership>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    communityId: {
      type: Schema.Types.ObjectId,
      ref: "Community",
      required: true,
    },
    role: {
      type: String,
      enum: ["member", "mod", "admin"],
      default: "member",
    },
    lastReadAt: {
      type: Date,
      default: () => new Date(),
    },
  },
  { timestamps: true }
);

MembershipSchema.index({ userId: 1, communityId: 1 }, { unique: true });

export const Membership: Model<IMembership> =
  mongoose.models.Membership ||
  mongoose.model<IMembership>("Membership", MembershipSchema);
