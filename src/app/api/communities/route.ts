import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PREVIEW_COMMUNITIES } from "@/lib/preview-data";
import { ensureSeededCommunities } from "@/lib/seed";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";

export async function GET() {
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({
      communities: PREVIEW_COMMUNITIES,
      previewMode: true,
    });
  }

  try {
    await connectDB();
    await ensureSeededCommunities();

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
      joined: joinedIds.has(c._id.toString()),
    }));

    return NextResponse.json({ communities: result });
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
    const icon = String(body.icon ?? "✨").trim() || "✨";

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
