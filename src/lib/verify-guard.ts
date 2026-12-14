import type { Session } from "next-auth";
import { NextResponse } from "next/server";
import { isResendConfigured } from "@/lib/email";

export function checkVerifiedSession(
  session: Session | null
): NextResponse | null {
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (!isResendConfigured()) {
    return null;
  }
  const verified = (session.user as unknown as { emailVerified?: boolean })
    .emailVerified;
  if (verified === false) {
    return NextResponse.json(
      {
        error:
          "Please verify your email address before performing this action.",
      },
      { status: 403 }
    );
  }
  return null;
}
