import type { Session } from "next-auth";
import { AuditLog } from "@/models/AuditLog";

const BUILTIN_SUPER_ADMINS = new Set([
  "yash1225271@jmit.ac.in",
  "arush1225042@jmit.ac.in",
]);

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return BUILTIN_SUPER_ADMINS.has(email.trim().toLowerCase());
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (BUILTIN_SUPER_ADMINS.has(normalized)) return true;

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

export function isSuperAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  return isSuperAdminEmail(session.user.email);
}

export function isModOrAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  const role = (session.user as unknown as { role?: string }).role;
  return role === "admin" || role === "mod" || isAdminEmail(session.user.email);
}

/**
 * Numeric rank for strict role hierarchy:
 * 4 = built-in super admin, 3 = admin, 2 = mod, 1 = faculty, 0 = student
 */
export function getRoleRank(
  role?: string | null,
  email?: string | null
): number {
  if (isSuperAdminEmail(email)) return 4;
  if (role === "admin") return 3;
  if (role === "mod") return 2;
  if (role === "faculty") return 1;
  return 0;
}

export function canManageUser(params: {
  actorId: string;
  actorRole?: string | null;
  actorEmail?: string | null;
  targetId: string;
  targetRole?: string | null;
  targetEmail?: string | null;
}): { allowed: boolean; reason?: string } {
  if (params.actorId === params.targetId) {
    return {
      allowed: false,
      reason: "You cannot modify your own role or ban yourself.",
    };
  }
  if (isSuperAdminEmail(params.targetEmail)) {
    return {
      allowed: false,
      reason: "Built-in super admin accounts cannot be modified.",
    };
  }
  const actorRank = getRoleRank(params.actorRole, params.actorEmail);
  const targetRank = getRoleRank(params.targetRole, params.targetEmail);

  if (actorRank <= targetRank) {
    return {
      allowed: false,
      reason: "You can only manage users with a lower role than yours.",
    };
  }

  return { allowed: true };
}

export async function logAdminAction(params: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetType:
    | "user"
    | "post"
    | "comment"
    | "space"
    | "chat"
    | "emoji"
    | "config"
    | "report";
  targetLabel: string;
  details?: string;
}): Promise<void> {
  try {
    await AuditLog.create(params);
  } catch {
    // Non-fatal audit logging failure
  }
}
