import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isModOrAdminSession } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { getModerationConfig, moderateText } from "@/lib/moderation";

export async function POST(req: Request) {
  const session = await auth();
  if (!isModOrAdminSession(session)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const text = String(body.text ?? "").slice(0, 2000);
    if (!text.trim()) {
      return NextResponse.json({
        hasViolation: false,
        matchedWords: [],
        cleanText: "",
        action: "censor",
        enabled: true,
      });
    }

    await connectDB();
    const config = await getModerationConfig();
    const override = {
      enabled:
        typeof body.enabled === "boolean" ? body.enabled : config.enabled,
      customWords: Array.isArray(body.customWords)
        ? body.customWords.map((w: unknown) => String(w))
        : config.customWords,
      allowedWords: Array.isArray(body.allowedWords)
        ? body.allowedWords.map((w: unknown) => String(w))
        : config.allowedWords,
    };

    const result = moderateText(text, override);
    return NextResponse.json({
      ...result,
      action:
        body.action === "block" || body.action === "censor"
          ? body.action
          : config.action,
      enabled: override.enabled,
    });
  } catch (err) {
    console.error("POST /api/admin/moderation/test error:", err);
    return NextResponse.json(
      { error: "Failed to run filter test." },
      { status: 500 }
    );
  }
}
