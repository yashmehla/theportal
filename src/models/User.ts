import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  image?: string;
  department: string;
  batchYear: string;
  role: "student" | "faculty" | "admin";
  isBanned: boolean;
  emailVerified: boolean;
  verificationTokenHash?: string;
  verificationExpires?: Date;
  resetTokenHash?: string;
  resetExpires?: Date;
  bio?: string;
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
      enum: ["student", "faculty", "admin"],
      default: "student",
    },
    isBanned: { type: Boolean, default: false },
    emailVerified: { type: Boolean, default: false },
    verificationTokenHash: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    bio: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
