import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { isAdminEmail } from "@/lib/admin";
import { inferBatchYearFromEmail } from "@/lib/batch-year";
import {
  doesFirstNameMatchEmail,
  getAllowedEmailDomain,
  isEmailAllowed,
} from "@/lib/domain";
import { getPublicSiteConfig } from "@/lib/site-config";
import {
  generateEmailToken,
  isResendConfigured,
  sendVerificationEmail,
} from "@/lib/email";
import { User } from "@/models/User";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const department = String(body.department ?? "CSE").trim();
    const batchYear = inferBatchYearFromEmail(email);

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        {
          error:
            "Name, valid email, and password (min 6 characters) are required.",
        },
        { status: 400 }
      );
    }

    if (!isEmailAllowed(email)) {
      const domain = getAllowedEmailDomain();
      return NextResponse.json(
        { error: `Only @${domain} email addresses are allowed to register.` },
        { status: 403 }
      );
    }

    if (!doesFirstNameMatchEmail(name, email)) {
      return NextResponse.json(
        {
          error:
            "Your first name must match the name on your campus email (e.g. \"Yash\" for yash1225271@jmit.ac.in).",
        },
        { status: 400 }
      );
    }

    await connectDB();
    const siteConfig = await getPublicSiteConfig();
    if (siteConfig.registrationLocked && !isAdminEmail(email)) {
      return NextResponse.json(
        {
          error:
            "New account registrations are temporarily paused by an administrator.",
        },
        { status: 403 }
      );
    }
    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const shouldVerify = isResendConfigured();
    const tokenData = shouldVerify ? generateEmailToken() : null;

    const user = await User.create({
      name,
      email,
      passwordHash,
      department,
      batchYear,
      role: isAdminEmail(email) ? "admin" : "student",
      emailVerified: !shouldVerify,
      ...(tokenData
        ? {
            verificationTokenHash: tokenData.tokenHash,
            verificationExpires: new Date(Date.now() + 1000 * 60 * 60 * 24),
          }
        : {}),
    });

    if (shouldVerify && tokenData) {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        rawToken: tokenData.rawToken,
      }).catch((e) => {
        console.error("Failed to send verification email:", e);
      });
    }

    return NextResponse.json(
      {
        requiresVerification: shouldVerify,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          department: user.department,
          batchYear: user.batchYear,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("Register error:", err);
    const mongoErr = err as { code?: number; name?: string; message?: string };
    if (mongoErr?.code === 11000) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    if (
      mongoErr?.name === "MongooseServerSelectionError" ||
      mongoErr?.message?.includes("MONGODB_URI")
    ) {
      return NextResponse.json(
        {
          error:
            "Database connection failed. Check MONGODB_URI and MongoDB Atlas Network Access (0.0.0.0/0).",
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Failed to register account." },
      { status: 500 }
    );
  }
}
