import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { NameChangeRequest } from "@/models/NameChangeRequest";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !isAdminSession(session)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    await connectDB();
    const docs = await NameChangeRequest.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("userId", "name email department batchYear emailVerified")
      .lean();

    const sorted = docs.sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return NextResponse.json({
      requests: sorted.map((r) => {
        const u = r.userId as unknown as {
          _id?: { toString(): string };
          name?: string;
          email?: string;
          department?: string;
          batchYear?: string;
          emailVerified?: boolean;
        } | null;
        return {
          _id: r._id.toString(),
          user: {
            _id: u?._id?.toString() ?? "",
            name: u?.name ?? r.currentName,
            email: u?.email ?? "",
            department: u?.department ?? "",
            batchYear: u?.batchYear ?? "",
            emailVerified: Boolean(u?.emailVerified),
          },
          currentName: r.currentName,
          requestedName: r.requestedName,
          reason: r.reason || "",
          status: r.status,
          reviewedByEmail: r.reviewedByEmail || "",
          reviewNote: r.reviewNote || "",
          createdAt: r.createdAt,
          reviewedAt: r.reviewedAt || null,
        };
      }),
    });
  } catch (err) {
    console.error("GET /api/admin/name-requests error:", err);
    return NextResponse.json(
      { error: "Failed to load name change requests." },
      { status: 500 }
    );
  }
}
