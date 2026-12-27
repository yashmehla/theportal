import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession, isModOrAdminSession, logAdminAction } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { AuditLog } from "@/models/AuditLog";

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
    const targetType = searchParams.get("targetType")?.trim() || "";
    const action = searchParams.get("action")?.trim() || "";
    const isCsv = searchParams.get("export") === "csv";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(
      100,
      Math.max(10, parseInt(searchParams.get("limit") || "40", 10) || 40)
    );

    const filter: Record<string, unknown> = {};
    if (targetType && targetType !== "all") {
      filter.targetType = targetType;
    }
    if (action && action !== "all") {
      filter.action = action;
    }
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(safe, "i");
      filter.$or = [
        { actorEmail: re },
        { action: re },
        { targetLabel: re },
        { details: re },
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
          action: "EXPORT_AUDIT_CSV",
          targetType: "config",
          targetLabel: "audit-log-export",
          details: `filters: type=${targetType || "all"}, action=${action || "all"}`,
        });
      }
      const rows = await AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .limit(2000)
        .lean();

      const header = ["Timestamp", "Actor", "Action", "Target Type", "Target", "Details"].join(",");
      const lines = rows.map((l) =>
        [
          csvCell(new Date(l.createdAt).toISOString()),
          csvCell(l.actorEmail),
          csvCell(l.action),
          csvCell(l.targetType),
          csvCell(l.targetLabel),
          csvCell(l.details || ""),
        ].join(",")
      );

      return new NextResponse([header, ...lines].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="portal-audit-log.csv"',
        },
      });
    }

    const [logs, total, actionTypes] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
      AuditLog.distinct("action"),
    ]);

    return NextResponse.json({
      logs: logs.map((l) => ({
        _id: l._id.toString(),
        actorEmail: l.actorEmail,
        action: l.action,
        targetType: l.targetType,
        targetLabel: l.targetLabel,
        details: l.details || "",
        createdAt: l.createdAt,
      })),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      actionTypes: (actionTypes as string[]).sort(),
    });
  } catch (err) {
    console.error("GET /api/admin/audit error:", err);
    return NextResponse.json(
      { error: "Failed to load audit log." },
      { status: 500 }
    );
  }
}
