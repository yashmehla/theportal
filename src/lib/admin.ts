import type { Session } from "next-auth";

const BUILTIN_ADMINS = new Set([
  "yash1225271@jmit.ac.in",
  "arush1225042@jmit.ac.in",
]);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (BUILTIN_ADMINS.has(normalized)) return true;

  const extra = process.env.ADMIN_EMAILS ?? "";
  const extraSet = extra
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return extraSet.includes(normalized);
}

export function isAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  const role = (session.user as unknown as { role?: string }).role;
  return role === "admin" || isAdminEmail(session.user.email);
}
