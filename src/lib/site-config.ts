import { connectDB } from "@/lib/db";
import { SiteConfig, type AnnouncementType } from "@/models/SiteConfig";

export interface PublicSiteConfig {
  announcementEnabled: boolean;
  announcementText: string;
  announcementType: AnnouncementType;
  announcementLink: string;
  readOnlyMode: boolean;
  readOnlyMessage: string;
  registrationLocked: boolean;
  chatSlowModeSeconds: number;
  updatedBy: string;
  updatedAt: string | null;
}

const DEFAULT_CONFIG: PublicSiteConfig = {
  announcementEnabled: false,
  announcementText: "",
  announcementType: "info",
  announcementLink: "",
  readOnlyMode: false,
  readOnlyMessage: "The Portal is temporarily in read-only mode for maintenance.",
  registrationLocked: false,
  chatSlowModeSeconds: 0,
  updatedBy: "",
  updatedAt: null,
};

let cachedConfig: { value: PublicSiteConfig; expiresAt: number } | null = null;
const CACHE_TTL_MS = 10_000;

export function invalidateSiteConfigCache(): void {
  cachedConfig = null;
}

export async function getPublicSiteConfig(): Promise<PublicSiteConfig> {
  if (cachedConfig && cachedConfig.expiresAt > Date.now()) {
    return cachedConfig.value;
  }
  await connectDB();
  const doc = await SiteConfig.findOne({ key: "default" }).lean();
  const value: PublicSiteConfig = doc
    ? {
        announcementEnabled: Boolean(doc.announcementEnabled),
        announcementText: doc.announcementText || "",
        announcementType: doc.announcementType || "info",
        announcementLink: doc.announcementLink || "",
        readOnlyMode: Boolean(doc.readOnlyMode),
        readOnlyMessage:
          doc.readOnlyMessage ||
          "The Portal is temporarily in read-only mode for maintenance.",
        registrationLocked: Boolean(doc.registrationLocked),
        chatSlowModeSeconds: Math.max(0, Number(doc.chatSlowModeSeconds || 0)),
        updatedBy: doc.updatedBy || "",
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
      }
    : DEFAULT_CONFIG;

  cachedConfig = { value, expiresAt: Date.now() + CACHE_TTL_MS };
  return value;
}

export async function getOrCreateSiteConfigDoc() {
  await connectDB();
  let config = await SiteConfig.findOne({ key: "default" });
  if (!config) {
    config = await SiteConfig.create({ key: "default" });
  }
  return config;
}
