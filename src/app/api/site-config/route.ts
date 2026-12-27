import { NextResponse } from "next/server";
import { getPublicSiteConfig } from "@/lib/site-config";

export async function GET() {
  try {
    const config = await getPublicSiteConfig();
    return NextResponse.json(
      { config },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/site-config error:", err);
    return NextResponse.json(
      {
        config: {
          announcementEnabled: false,
          announcementText: "",
          announcementType: "info",
          announcementLink: "",
          readOnlyMode: false,
          readOnlyMessage: "",
          registrationLocked: false,
          chatSlowModeSeconds: 0,
        },
      },
      { status: 200 }
    );
  }
}
