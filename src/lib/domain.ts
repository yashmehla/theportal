export function getAllowedEmailDomain(): string | null {
  const raw = process.env.ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase();
  return raw ? raw.replace(/^@/, "") : null;
}

export function isEmailAllowed(email: string): boolean {
  const domain = getAllowedEmailDomain();
  if (!domain) return true;
  return email.trim().toLowerCase().endsWith(`@${domain}`);
}

export function doesFirstNameMatchEmail(name: string, email: string): boolean {
  const local = email.trim().toLowerCase().split("@")[0] || "";
  const alphaPrefix = local.match(/^[a-z]+/)?.[0] || "";
  if (alphaPrefix.length < 2) return true;

  const firstName =
    name
      .trim()
      .toLowerCase()
      .split(/\s+/)[0]
      ?.replace(/[^a-z]/g, "") || "";

  if (firstName.length < 2) return false;
  if (firstName === alphaPrefix) return true;

  if (alphaPrefix.length === 2) {
    return firstName.startsWith(alphaPrefix);
  }

  return (
    firstName.length >= 3 &&
    (firstName.startsWith(alphaPrefix) || alphaPrefix.startsWith(firstName))
  );
}
