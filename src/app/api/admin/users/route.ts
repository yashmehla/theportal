import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  isAdminSession,
  isModOrAdminSession,
  isSuperAdminEmail,
  logAdminAction,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { ONLINE_WINDOW_MS } from "@/lib/presence";

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const role = searchParams.get("role")?.trim() || "all";
    const status = searchParams.get("status")?.trim() || "all";
    const dept = searchParams.get("dept")?.trim() || "all";
    const batch = searchParams.get("batch")?.trim() || "all";
    const isCsv = searchParams.get("export") === "csv";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(
      100,
      Math.max(10, parseInt(searchParams.get("limit") || "25", 10) || 25)
    );

    const now = new Date();
    const onlineCutoff = new Date(now.getTime() - ONLINE_WINDOW_MS);
    const filter: Record<string, unknown> = {};

    if (role !== "all" && ["student", "faculty", "mod", "admin"].includes(role)) {
      filter.role = role;
    }
    if (dept !== "all") {
      filter.department = dept;
    }
    if (batch !== "all") {
      filter.batchYear = batch;
    }
    if (status === "verified") filter.emailVerified = true;
    else if (status === "unverified") filter.emailVerified = { $ne: true };
    else if (status === "banned") filter.isBanned = true;
    else if (status === "timed_out") filter.timeoutUntil = { $gt: now };
    else if (status === "online") filter.lastActiveAt = { $gte: onlineCutoff };

    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(safe, "i");
      filter.$or = [
        { name: re },
        { email: re },
        { department: re },
        { batchYear: re },
      ];
    }

    await connectDB();

    if (isCsv) {
      if (!isAdminSession(session)) {
        return NextResponse.json(
          { error: "Admin access required for CSV export." },
          { status: 403 }
        );
      }
      if (session?.user?.id) {
        await logAdminAction({
          actorId: session.user.id,
          actorEmail: session.user.email || "",
          action: "EXPORT_USERS_CSV",
          targetType: "user",
          targetLabel: "users-export",
          details: `filters: role=${role}, status=${status}, dept=${dept}, batch=${batch}`,
        });
      }
      const rows = await User.find(filter)
        .sort({ createdAt: -1 })
        .limit(5000)
        .select(
          "name email department batchYear role emailVerified isBanned timeoutUntil moderationStrikes lastActiveAt createdAt"
        )
        .lean();

      const header = [
        "Name",
        "Email",
        "Department",
        "Batch",
        "Role",
        "Email Verified",
        "Banned",
        "Strikes",
        "Timeout Until",
        "Last Active",
        "Joined",
      ].join(",");

      const lines = rows.map((u) =>
        [
          csvCell(u.name),
          csvCell(u.email),
          csvCell(u.department),
          csvCell(u.batchYear),
          csvCell(u.role),
          csvCell(u.emailVerified ? "Yes" : "No"),
          csvCell(u.isBanned ? "Yes" : "No"),
          csvCell(u.moderationStrikes || 0),
          csvCell(u.timeoutUntil ? new Date(u.timeoutUntil).toISOString() : ""),
          csvCell(u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : ""),
          csvCell(new Date(u.createdAt).toISOString()),
        ].join(",")
      );

      return new NextResponse([header, ...lines].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="portal-users.csv"',
        },
      });
    }

    const [users, total, departments, batches] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select(
          "name email department batchYear role emailVerified isBanned timeoutUntil moderationStrikes lastActiveAt createdAt"
        )
        .lean(),
      User.countDocuments(filter),
      User.distinct("department"),
      User.distinct("batchYear"),
    ]);

    return NextResponse.json({
      users: users.map((u) => {
        const lastActiveMs = u.lastActiveAt
          ? new Date(u.lastActiveAt).getTime()
          : 0;
        return {
          _id: u._id.toString(),
          name: u.name,
          email: u.email,
          department: u.department || "General",
          batchYear: u.batchYear || "",
          role: u.role,
          isSuperAdmin: isSuperAdminEmail(u.email),
          emailVerified: Boolean(u.emailVerified),
          isBanned: Boolean(u.isBanned),
          timeoutUntil: u.timeoutUntil
            ? new Date(u.timeoutUntil).toISOString()
            : null,
          moderationStrikes: Number(u.moderationStrikes || 0),
          isOnline: Boolean(lastActiveMs && now.getTime() - lastActiveMs <= ONLINE_WINDOW_MS),
          lastActiveAt: u.lastActiveAt
            ? new Date(u.lastActiveAt).toISOString()
            : null,
          createdAt: u.createdAt,
        };
      }),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      departments: (departments as string[]).filter(Boolean).sort(),
      batches: (batches as string[]).filter(Boolean).sort().reverse(),
    });
  } catch (err) {
    console.error("GET /api/admin/users error:", err);
    return NextResponse.json(
      { error: "Failed to load users." },
      { status: 500 }
    );
  }
}
