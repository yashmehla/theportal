export function getAllowedEmailDomain(): string | null {
  const raw = process.env.ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase();
  return raw ? raw.replace(/^@/, "") : null;
}

export function isEmailAllowed(email: string): boolean {
  const domain = getAllowedEmailDomain();
  if (!domain) return true;
  return email.trim().toLowerCase().endsWith(`@${domain}`);
}
