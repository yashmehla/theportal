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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildEmailTemplate(params: {
  preheader: string;
  badge: string;
  title: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  expiryNote: string;
}): string {
  const baseUrl = getBaseUrl();
  const logoUrl = `${baseUrl}/portal-logo.png`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(params.title)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111;">
    <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">
      ${escapeHtml(params.preheader)}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f4f5; padding: 40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 520px;">
            <tr>
              <td align="center" style="padding-bottom: 20px;">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="vertical-align: middle; padding-right: 10px;">
                      <img src="${logoUrl}" width="40" height="40" alt="The Portal" style="display: block; border: 1px solid #e4e4e7; border-radius: 8px; background-color: #ffffff;" />
                    </td>
                    <td style="vertical-align: middle;">
                      <span style="font-size: 17px; font-weight: 700; color: #111111; letter-spacing: -0.02em;">
                        The Portal
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #ffffff; border: 1px solid #e4e4e7; border-top: 4px solid #5c8a73; border-radius: 10px; overflow: hidden;">
                  <tr>
                    <td style="padding: 32px 32px 28px;">
                      <span style="display: inline-block; padding: 3px 9px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #6b4347; background-color: #faf3f4; border: 1px solid #d1b0b3; border-radius: 4px;">
                        ${escapeHtml(params.badge)}
                      </span>
                      <h1 style="margin: 16px 0 12px; font-size: 22px; line-height: 1.25; font-weight: 700; color: #111111; letter-spacing: -0.02em;">
                        ${escapeHtml(params.title)}
                      </h1>
                      <p style="margin: 0 0 12px; font-size: 15px; line-height: 1.65; color: #27272a;">
                        ${escapeHtml(params.greeting)}
                      </p>
                      <p style="margin: 0 0 26px; font-size: 15px; line-height: 1.65; color: #52525b;">
                        ${escapeHtml(params.body)}
                      </p>
                      <table role="presentation" cellspacing="0" cellpadding="0">
                        <tr>
                          <td style="border-radius: 7px; background-color: #5c8a73;">
                            <a href="${params.ctaUrl}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 14px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 7px;">
                              ${escapeHtml(params.ctaLabel)}
                            </a>
                          </td>
                        </tr>
                      </table>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 28px;">
                        <tr>
                          <td style="padding: 14px 16px; background-color: #fafafa; border: 1px solid #f0f0f2; border-radius: 8px;">
                            <p style="margin: 0 0 6px; font-size: 12px; line-height: 1.5; color: #52525b;">
                              ${escapeHtml(params.expiryNote)}
                            </p>
                            <p style="margin: 0; font-size: 11px; line-height: 1.5; color: #71717a; word-break: break-all;">
                              Direct link: <a href="${params.ctaUrl}" style="color: #5c8a73; text-decoration: underline;">${params.ctaUrl}</a>
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding: 20px 16px 0; font-size: 11px; line-height: 1.5; color: #71717a;">
                <strong>The Portal</strong> &middot; ${baseUrl.replace(/^https?:\/\//, "")}<br />
                Automated campus account notification
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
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
    html: buildEmailTemplate({
      preheader: "Confirm your email address to activate your account.",
      badge: "Account Verification",
      title: "Verify your email address",
      greeting: `Hi ${params.name},`,
      body: "Welcome to The Portal. Confirm your campus email address below to activate your account and join spaces, discussions, and live rooms.",
      ctaLabel: "Verify Email Address",
      ctaUrl: verifyUrl,
      expiryNote:
        "This verification link expires in 24 hours. If you did not create an account, you can safely ignore this email.",
    }),
  });

  return true;
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;

  const resend = new Resend(apiKey);
  const homeUrl = getBaseUrl();

  await resend.emails.send({
    from: getSender(),
    to: params.to,
    subject: "Welcome to The Portal",
    html: buildEmailTemplate({
      preheader: "Your account is verified. Explore campus spaces and discussions.",
      badge: "Welcome",
      title: "Welcome to The Portal",
      greeting: `Hi ${params.name},`,
      body: "Thank you for verifying your account. You can now join your department, batch, and club spaces, publish discussions, showcase projects, and chat in live rooms.",
      ctaLabel: "Open The Portal",
      ctaUrl: homeUrl,
      expiryNote:
        "You are receiving this email because your account on The Portal was just activated.",
    }),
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
    html: buildEmailTemplate({
      preheader: "Use this link to set a new password for your account.",
      badge: "Password Reset",
      title: "Reset your password",
      greeting: `Hi ${params.name},`,
      body: "We received a request to reset the password for your account on The Portal. Click the button below to choose a new password.",
      ctaLabel: "Reset Password",
      ctaUrl: resetUrl,
      expiryNote:
        "This reset link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.",
    }),
  });

  return true;
}
