import type { Session } from "next-auth";
import { AuditLog } from "@/models/AuditLog";

export const PRIMARY_SUPER_ADMIN_EMAIL = "yash1225271@jmit.ac.in";

export function isPrimarySuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;
}

export function isSuperAdminEmail(email?: string | null): boolean {
  return isPrimarySuperAdminEmail(email);
}

export function isSuperAdminUser(user?: {
  email?: string | null;
  role?: string | null;
  isSuperAdmin?: boolean | null;
} | null): boolean {
  if (!user) return false;
  if (isPrimarySuperAdminEmail(user.email)) return true;
  return user.role === "admin" && Boolean(user.isSuperAdmin);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (normalized === PRIMARY_SUPER_ADMIN_EMAIL) return true;

  const extra = process.env.ADMIN_EMAILS ?? "";
  const extraSet = extra
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return extraSet.includes(normalized);
}

export function isAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  const u = session.user as unknown as {
    role?: string;
    isSuperAdmin?: boolean;
  };
  return (
    u.role === "admin" ||
    Boolean(u.isSuperAdmin) ||
    isAdminEmail(session.user.email)
  );
}

export function isPrimarySuperAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  return isPrimarySuperAdminEmail(session.user.email);
}

export function isSuperAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  const u = session.user as unknown as {
    role?: string;
    isSuperAdmin?: boolean;
  };
  return (
    isPrimarySuperAdminEmail(session.user.email) ||
    (u.role === "admin" && Boolean(u.isSuperAdmin))
  );
}

export function isModOrAdminSession(session: Session | null): boolean {
  if (!session?.user) return false;
  const u = session.user as unknown as {
    role?: string;
    isSuperAdmin?: boolean;
  };
  return (
    u.role === "admin" ||
    u.role === "mod" ||
    Boolean(u.isSuperAdmin) ||
    isAdminEmail(session.user.email)
  );
}

/**
 * Numeric rank for strict role hierarchy:
 * 5 = primary super admin (yash1225271@jmit.ac.in)
 * 4 = delegated super admin (role=admin, isSuperAdmin=true)
 * 3 = admin
 * 2 = mod
 * 1 = faculty
 * 0 = student
 */
export function getRoleRank(
  role?: string | null,
  email?: string | null,
  isSuperAdminFlag?: boolean
): number {
  if (isPrimarySuperAdminEmail(email)) return 5;
  if (role === "admin" && isSuperAdminFlag) return 4;
  if (role === "admin") return 3;
  if (role === "mod") return 2;
  if (role === "faculty") return 1;
  return 0;
}

export function canManageUser(params: {
  actorId: string;
  actorRole?: string | null;
  actorEmail?: string | null;
  actorIsSuperAdmin?: boolean;
  targetId: string;
  targetRole?: string | null;
  targetEmail?: string | null;
  targetIsSuperAdmin?: boolean;
}): { allowed: boolean; reason?: string } {
  if (params.actorId === params.targetId) {
    return {
      allowed: false,
      reason: "You cannot modify your own role or ban yourself.",
    };
  }
  if (isPrimarySuperAdminEmail(params.targetEmail)) {
    return {
      allowed: false,
      reason: "The primary super admin account cannot be modified.",
    };
  }
  const actorRank = getRoleRank(
    params.actorRole,
    params.actorEmail,
    params.actorIsSuperAdmin
  );
  const targetRank = getRoleRank(
    params.targetRole,
    params.targetEmail,
    params.targetIsSuperAdmin
  );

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
