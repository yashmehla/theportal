import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  image?: string;
  department: string;
  batchYear: string;
  role: "student" | "faculty" | "mod" | "admin";
  isSuperAdmin?: boolean;
  isBanned: boolean;
  timeoutUntil?: Date | null;
  moderationStrikes: number;
  emailVerified: boolean;
  verificationTokenHash?: string;
  verificationExpires?: Date;
  resetTokenHash?: string;
  resetExpires?: Date;
  bio?: string;
  themePreference?: "system" | "light" | "dark";
  lastActiveAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, select: false },
    image: { type: String },
    department: { type: String, default: "General", trim: true },
    batchYear: { type: String, default: "2027", trim: true },
    role: {
      type: String,
      enum: ["student", "faculty", "mod", "admin"],
      default: "student",
    },
    isSuperAdmin: { type: Boolean, default: false },
    isBanned: { type: Boolean, default: false },
    timeoutUntil: { type: Date, default: null },
    moderationStrikes: { type: Number, default: 0 },
    lastActiveAt: { type: Date, default: null },
    emailVerified: { type: Boolean, default: false },
    verificationTokenHash: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    bio: { type: String, default: "", maxlength: 300 },
    themePreference: {
      type: String,
      enum: ["system", "light", "dark"],
      default: "system",
    },
  },
  { timestamps: true }
);

UserSchema.index({ lastActiveAt: -1 });
UserSchema.index({ department: 1, batchYear: 1 });
UserSchema.index({ role: 1, isBanned: 1 });
UserSchema.index({ createdAt: -1 });

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
