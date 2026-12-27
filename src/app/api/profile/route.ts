import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const updates: Record<string, string> = {};

    await connectDB();
    const existing = await User.findById(session.user.id).select("name").lean();
    if (!existing) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (
      typeof body.name === "string" &&
      body.name.trim() &&
      body.name.trim() !== existing.name
    ) {
      return NextResponse.json(
        { error: "Display name changes require admin review." },
        { status: 403 }
      );
    }

    if (typeof body.department === "string" && body.department.trim()) {
      updates.department = body.department.trim().slice(0, 40);
    }
    if (typeof body.batchYear === "string" && body.batchYear.trim()) {
      updates.batchYear = body.batchYear.trim().slice(0, 10);
    }
    if (typeof body.bio === "string") {
      updates.bio = body.bio.trim().slice(0, 300);
    }
    if (body.themePreference !== undefined) {
      if (
        body.themePreference !== "system" &&
        body.themePreference !== "light" &&
        body.themePreference !== "dark"
      ) {
        return NextResponse.json(
          { error: "Invalid theme preference." },
          { status: 400 }
        );
      }
      updates.themePreference = body.themePreference;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid profile updates provided." },
        { status: 400 }
      );
    }

    const user = await User.findByIdAndUpdate(
      session.user.id,
      { $set: updates },
      { new: true }
    )
      .select("-passwordHash -verificationTokenHash -verificationExpires -resetTokenHash -resetExpires")
      .lean();

    return NextResponse.json({ user });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
