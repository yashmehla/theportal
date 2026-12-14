import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import {
  generateEmailToken,
  isResendConfigured,
  sendPasswordResetEmail,
} from "@/lib/email";
import { User } from "@/models/User";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email) {
      return NextResponse.json(
        { error: "Email address is required." },
        { status: 400 }
      );
    }

    if (!isResendConfigured()) {
      return NextResponse.json(
        { error: "Email service is not configured yet." },
        { status: 503 }
      );
    }

    await connectDB();
    const user = await User.findOne({ email });
    if (user && !user.isBanned) {
      const { rawToken, tokenHash } = generateEmailToken();
      user.resetTokenHash = tokenHash;
      user.resetExpires = new Date(Date.now() + 1000 * 60 * 60);
      await user.save();

      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        rawToken,
      });
    }

    return NextResponse.json({ sent: true });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Failed to send reset email." },
      { status: 500 }
    );
  }
}
