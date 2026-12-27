import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isModOrAdminSession, logAdminAction } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import {
  getModerationConfig,
  invalidateModerationConfigCache,
} from "@/lib/moderation";

export async function GET() {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    await connectDB();
    const config = await getModerationConfig();
    return NextResponse.json({ config });
  } catch (err) {
    console.error("GET /api/admin/moderation error:", err);
    return NextResponse.json(
      { error: "Failed to load moderation config." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!isModOrAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const body = await req.json();
    await connectDB();
    const config = await getModerationConfig();

    if (typeof body.enabled === "boolean") {
      config.enabled = body.enabled;
    }
    if (body.action === "censor" || body.action === "block") {
      config.action = body.action;
    }
    if (
      typeof body.strikesBeforeTimeout === "number" &&
      body.strikesBeforeTimeout >= 1 &&
      body.strikesBeforeTimeout <= 10
    ) {
      config.strikesBeforeTimeout = Math.floor(body.strikesBeforeTimeout);
    }
    if (
      typeof body.timeoutMinutes === "number" &&
      body.timeoutMinutes >= 1 &&
      body.timeoutMinutes <= 10080
    ) {
      config.timeoutMinutes = Math.floor(body.timeoutMinutes);
    }
    if (Array.isArray(body.customWords)) {
      config.customWords = Array.from(
        new Set(
          body.customWords
            .map((w: unknown) => String(w).trim().toLowerCase())
            .filter(Boolean)
        )
      );
    }
    if (Array.isArray(body.allowedWords)) {
      config.allowedWords = Array.from(
        new Set(
          body.allowedWords
            .map((w: unknown) => String(w).trim().toLowerCase())
            .filter(Boolean)
        )
      );
    }
    config.updatedBy = session.user.email || "";
    await config.save();
    invalidateModerationConfigCache();

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: "UPDATE_WORD_FILTER",
      targetType: "space",
      targetLabel: "global-moderation",
      details: `enabled=${config.enabled}, action=${config.action}, timeout=${config.timeoutMinutes}m, strikes=${config.strikesBeforeTimeout}`,
    });

    return NextResponse.json({ config });
  } catch (err) {
    console.error("PUT /api/admin/moderation error:", err);
    return NextResponse.json(
      { error: "Failed to save moderation config." },
      { status: 500 }
    );
  }
}
