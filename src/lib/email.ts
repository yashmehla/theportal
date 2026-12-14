import crypto from "crypto";
import { Resend } from "resend";

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function generateEmailToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashEmailToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashEmailToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function getBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://portal.mxhl.in"
  );
}

function getSender(): string {
  return process.env.EMAIL_FROM || "The Portal <noreply@portal.mxhl.in>";
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  rawToken: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;

  const resend = new Resend(apiKey);
  const verifyUrl = `${getBaseUrl()}/verify-email?token=${encodeURIComponent(
    params.rawToken
  )}`;

  await resend.emails.send({
    from: getSender(),
    to: params.to,
    subject: "Verify your email for The Portal",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111111;">
        <h2 style="margin: 0 0 12px; font-size: 20px;">Verify your account</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3f46;">
          Hi ${params.name}, confirm your email address to activate your account on The Portal.
        </p>
        <a href="${verifyUrl}" style="display: inline-block; background: #5c8a73; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 14px; font-weight: 600;">
          Verify Email
        </a>
        <p style="margin: 18px 0 0; font-size: 12px; color: #71717a;">
          This link expires in 24 hours. If you did not create an account, you can ignore this email.
        </p>
      </div>
    `,
  });

  return true;
}

export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  rawToken: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;

  const resend = new Resend(apiKey);
  const resetUrl = `${getBaseUrl()}/reset-password?token=${encodeURIComponent(
    params.rawToken
  )}`;

  await resend.emails.send({
    from: getSender(),
    to: params.to,
    subject: "Reset your password for The Portal",
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111111;">
        <h2 style="margin: 0 0 12px; font-size: 20px;">Reset your password</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3f46;">
          Hi ${params.name}, click the button below to choose a new password for your account on The Portal.
        </p>
        <a href="${resetUrl}" style="display: inline-block; background: #5c8a73; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 14px; font-weight: 600;">
          Reset Password
        </a>
        <p style="margin: 18px 0 0; font-size: 12px; color: #71717a;">
          This link expires in 1 hour. If you did not request a password reset, you can ignore this email.
        </p>
      </div>
    `,
  });

  return true;
}
