import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import {
  generateEmailToken,
  hashEmailToken,
  isResendConfigured,
  sendVerificationEmail,
  sendWelcomeEmail,
} from "@/lib/email";
import { User } from "@/models/User";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = String(body.token ?? "").trim();
    if (!token) {
      return NextResponse.json(
        { error: "Verification token is required." },
        { status: 400 }
      );
    }

    await connectDB();
    const tokenHash = hashEmailToken(token);
    const user = await User.findOne({
      verificationTokenHash: tokenHash,
      verificationExpires: { $gt: new Date() },
    }).select("+verificationTokenHash +verificationExpires");

    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired verification link." },
        { status: 400 }
      );
    }

    user.emailVerified = true;
    user.verificationTokenHash = undefined;
    user.verificationExpires = undefined;
    await user.save();

    await sendWelcomeEmail({
      to: user.email,
      name: user.name,
    }).catch((e) => {
      console.error("Failed to send welcome email:", e);
    });

    return NextResponse.json({ verified: true, email: user.email });
  } catch (err) {
    console.error("Verify email error:", err);
    return NextResponse.json(
      { error: "Failed to verify email." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email || !isResendConfigured()) {
      return NextResponse.json({ sent: true });
    }

    await connectDB();
    const user = await User.findOne({ email });
    if (user && !user.emailVerified) {
      const { rawToken, tokenHash } = generateEmailToken();
      user.verificationTokenHash = tokenHash;
      user.verificationExpires = new Date(Date.now() + 1000 * 60 * 60 * 24);
      await user.save();

      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        rawToken,
      });
    }

    return NextResponse.json({ sent: true });
  } catch (err) {
    console.error("Resend verification error:", err);
    return NextResponse.json(
      { error: "Failed to resend verification email." },
      { status: 500 }
    );
  }
}
