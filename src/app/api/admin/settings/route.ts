import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession, logAdminAction } from "@/lib/admin";
import {
  getOrCreateSiteConfigDoc,
  invalidateSiteConfigCache,
} from "@/lib/site-config";
import type { AnnouncementType } from "@/models/SiteConfig";

const ALLOWED_TYPES = new Set<AnnouncementType>([
  "info",
  "success",
  "warning",
  "urgent",
]);

export async function GET() {
  const session = await auth();
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const config = await getOrCreateSiteConfigDoc();
    return NextResponse.json({
      config: {
        announcementEnabled: Boolean(config.announcementEnabled),
        announcementText: config.announcementText || "",
        announcementType: config.announcementType || "info",
        announcementLink: config.announcementLink || "",
        readOnlyMode: Boolean(config.readOnlyMode),
        readOnlyMessage: config.readOnlyMessage || "",
        registrationLocked: Boolean(config.registrationLocked),
        chatSlowModeSeconds: Number(config.chatSlowModeSeconds || 0),
        updatedBy: config.updatedBy || "",
        updatedAt: config.updatedAt ? config.updatedAt.toISOString() : null,
      },
    });
  } catch (err) {
    console.error("GET /api/admin/settings error:", err);
    return NextResponse.json(
      { error: "Failed to load site settings." },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!isAdminSession(session) || !session?.user?.id) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const config = await getOrCreateSiteConfigDoc();
    const changes: string[] = [];

    if (typeof body.announcementEnabled === "boolean") {
      if (config.announcementEnabled !== body.announcementEnabled) {
        changes.push(`announcement=${body.announcementEnabled}`);
      }
      config.announcementEnabled = body.announcementEnabled;
    }
    if (typeof body.announcementText === "string") {
      config.announcementText = body.announcementText.trim().slice(0, 280);
    }
    if (
      typeof body.announcementType === "string" &&
      ALLOWED_TYPES.has(body.announcementType as AnnouncementType)
    ) {
      config.announcementType = body.announcementType as AnnouncementType;
    }
    if (typeof body.announcementLink === "string") {
      const link = body.announcementLink.trim().slice(0, 500);
      if (
        !link ||
        link.startsWith("/") ||
        link.startsWith("https://") ||
        link.startsWith("http://")
      ) {
        config.announcementLink = link;
      }
    }
    if (typeof body.readOnlyMode === "boolean") {
      if (config.readOnlyMode !== body.readOnlyMode) {
        changes.push(`readOnly=${body.readOnlyMode}`);
      }
      config.readOnlyMode = body.readOnlyMode;
    }
    if (typeof body.readOnlyMessage === "string" && body.readOnlyMessage.trim()) {
      config.readOnlyMessage = body.readOnlyMessage.trim().slice(0, 280);
    }
    if (typeof body.registrationLocked === "boolean") {
      if (config.registrationLocked !== body.registrationLocked) {
        changes.push(`regLocked=${body.registrationLocked}`);
      }
      config.registrationLocked = body.registrationLocked;
    }
    if (
      typeof body.chatSlowModeSeconds === "number" &&
      body.chatSlowModeSeconds >= 0 &&
      body.chatSlowModeSeconds <= 120
    ) {
      const s = Math.floor(body.chatSlowModeSeconds);
      if (config.chatSlowModeSeconds !== s) {
        changes.push(`globalSlowMode=${s}s`);
      }
      config.chatSlowModeSeconds = s;
    }

    config.updatedBy = session.user.email || "";
    await config.save();
    invalidateSiteConfigCache();

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: "UPDATE_SITE_CONFIG",
      targetType: "config",
      targetLabel: "site-controls",
      details: changes.length > 0 ? changes.join(", ") : "updated banner/messages",
    });

    return NextResponse.json({
      config: {
        announcementEnabled: Boolean(config.announcementEnabled),
        announcementText: config.announcementText || "",
        announcementType: config.announcementType || "info",
        announcementLink: config.announcementLink || "",
        readOnlyMode: Boolean(config.readOnlyMode),
        readOnlyMessage: config.readOnlyMessage || "",
        registrationLocked: Boolean(config.registrationLocked),
        chatSlowModeSeconds: Number(config.chatSlowModeSeconds || 0),
        updatedBy: config.updatedBy || "",
        updatedAt: config.updatedAt ? config.updatedAt.toISOString() : null,
      },
    });
  } catch (err) {
    console.error("PUT /api/admin/settings error:", err);
    return NextResponse.json(
      { error: "Failed to save site settings." },
      { status: 500 }
    );
  }
}
