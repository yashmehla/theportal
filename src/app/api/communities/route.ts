import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";

export async function GET() {
  try {
    await connectDB();

    const session = await auth();
    const communities = await Community.find()
      .sort({ type: 1, name: 1 })
      .lean();

    let joinedIds = new Set<string>();
    if (session?.user?.id) {
      const memberships = await Membership.find({
        userId: session.user.id,
      })
        .select("communityId")
        .lean();
      joinedIds = new Set(memberships.map((m) => m.communityId.toString()));
    }

    const result = communities.map((c) => ({
      _id: c._id.toString(),
      slug: c.slug,
      name: c.name,
      description: c.description,
      type: c.type,
      icon: c.icon,
      flairs: c.flairs,
      memberCount: c.memberCount,
      isPrivate: c.isPrivate,
      isChatLocked: Boolean(c.isChatLocked),
      isPostLocked: Boolean(c.isPostLocked),
      slowModeSeconds: Number(c.slowModeSeconds || 0),
      joined: joinedIds.has(c._id.toString()),
    }));

    return NextResponse.json(
      { communities: result },
      {
        headers: {
          "Cache-Control": session?.user?.id
            ? "private, max-age=15, stale-while-revalidate=30"
            : "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/communities error:", err);
    return NextResponse.json(
      { error: "Failed to load communities." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const rawSlug = String(body.slug ?? name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    const description = String(body.description ?? "").trim();
    const type = ["college", "department", "year", "club"].includes(body.type)
      ? body.type
      : "club";
    const icon = String(body.icon ?? "SPC").trim() || "SPC";
    const flairs = Array.isArray(body.flairs)
      ? body.flairs.map((f: unknown) => String(f).trim()).filter(Boolean)
      : undefined;

    if (type !== "club" && !isAdminSession(session)) {
      return NextResponse.json(
        {
          error:
            "Only admins can create Campus, Department, or Batch spaces. You can still create Club spaces.",
        },
        { status: 403 }
      );
    }

    if (!name || !rawSlug || !description) {
      return NextResponse.json(
        { error: "Name, slug, and description are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const existing = await Community.findOne({ slug: rawSlug });
    if (existing) {
      return NextResponse.json(
        { error: "A sub-community with this slug already exists." },
        { status: 409 }
      );
    }

    const community = await Community.create({
      slug: rawSlug,
      name,
      description,
      type,
      icon,
      ...(flairs && flairs.length > 0 ? { flairs } : {}),
      memberCount: 1,
      createdBy: session.user.id,
    });

    await Membership.create({
      userId: session.user.id,
      communityId: community._id,
      role: "admin",
    });

    return NextResponse.json(
      {
        community: {
          ...community.toObject(),
          _id: community._id.toString(),
          joined: true,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/communities error:", err);
    return NextResponse.json(
      { error: "Failed to create sub-community." },
      { status: 500 }
    );
  }
}
