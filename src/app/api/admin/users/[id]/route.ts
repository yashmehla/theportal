import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminEmail, isAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    const body = await req.json();

    await connectDB();
    const target = await User.findById(id);
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (isAdminEmail(target.email) && (body.isBanned === true || (body.role && body.role !== "admin"))) {
      return NextResponse.json(
        { error: "Built-in admin accounts cannot be demoted or banned." },
        { status: 400 }
      );
    }

    if (["student", "faculty", "admin"].includes(body.role)) {
      target.role = body.role;
    }
    if (typeof body.isBanned === "boolean") {
      target.isBanned = body.isBanned;
    }

    await target.save();

    return NextResponse.json({
      user: {
        _id: target._id.toString(),
        name: target.name,
        email: target.email,
        department: target.department,
        batchYear: target.batchYear,
        role: target.role,
        isBanned: Boolean(target.isBanned),
      },
    });
  } catch (err) {
    console.error("PATCH /api/admin/users/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update user." },
      { status: 500 }
    );
  }
}
