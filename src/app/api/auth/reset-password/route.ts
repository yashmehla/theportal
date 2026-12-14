import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { hashEmailToken } from "@/lib/email";
import { User } from "@/models/User";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = String(body.token ?? "").trim();
    const password = String(body.password ?? "");

    if (!token || password.length < 6) {
      return NextResponse.json(
        { error: "Valid reset token and password (min 6 chars) required." },
        { status: 400 }
      );
    }

    await connectDB();
    const tokenHash = hashEmailToken(token);
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetExpires: { $gt: new Date() },
    }).select("+resetTokenHash +resetExpires +passwordHash");

    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired password reset link." },
        { status: 400 }
      );
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.emailVerified = true;
    user.resetTokenHash = undefined;
    user.resetExpires = undefined;
    await user.save();

    return NextResponse.json({ reset: true });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json(
      { error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
