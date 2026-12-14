import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { PREVIEW_COMMUNITIES, PREVIEW_POSTS } from "@/lib/preview-data";
import { ensureSeededCommunities } from "@/lib/seed";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function GET(req: Request) {
  if (!process.env.MONGODB_URI) {
    const { searchParams } = new URL(req.url);
    const communitySlug = searchParams.get("community")?.trim() || "all";
    const sort = searchParams.get("sort")?.trim() || "hot";
    const flair = searchParams.get("flair")?.trim() || "";
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const joinedSlugs = new Set(
      PREVIEW_COMMUNITIES.filter((c) => c.joined).map((c) => c.slug)
    );

    let filtered = [...PREVIEW_POSTS];
    if (communitySlug === "home") {
      filtered = filtered.filter((p) => joinedSlugs.has(p.community.slug));
    } else if (communitySlug !== "all") {
      filtered = filtered.filter((p) => p.community.slug === communitySlug);
    }
    if (flair) {
      filtered = filtered.filter((p) => p.flair === flair);
    }
    if (q) {
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q)
      );
    }
    if (sort === "new") {
      filtered.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      filtered.sort((a, b) => b.score - a.score);
    }

    return NextResponse.json({ posts: filtered, previewMode: true });
  }

  try {
    await connectDB();
    await ensureSeededCommunities();

    const { searchParams } = new URL(req.url);
    const communitySlug = searchParams.get("community")?.trim() || "all";
    const sort = searchParams.get("sort")?.trim() || "hot";
    const flair = searchParams.get("flair")?.trim() || "";
    const q = searchParams.get("q")?.trim() || "";

    const session = await auth();
    const filter: Record<string, unknown> = {};

    if (communitySlug === "home" && session?.user?.id) {
      const memberships = await Membership.find({ userId: session.user.id })
        .select("communityId")
        .lean();
      const ids = memberships.map((m) => m.communityId);
      if (ids.length > 0) {
        filter.communityId = { $in: ids };
      }
    } else if (communitySlug !== "all" && communitySlug !== "home") {
      const community = await Community.findOne({ slug: communitySlug })
        .select("_id")
        .lean();
      if (!community) {
        return NextResponse.json({ posts: [] });
      }
      filter.communityId = community._id;
    }

    if (flair) {
      filter.flair = flair;
    }

    if (q) {
      filter.$or = [
        { title: { $regex: q, $options: "i" } },
        { content: { $regex: q, $options: "i" } },
      ];
    }

    const sortQuery: Record<string, 1 | -1> =
      sort === "new"
        ? { isPinned: -1, createdAt: -1 }
        : sort === "top"
          ? { isPinned: -1, score: -1, createdAt: -1 }
          : { isPinned: -1, score: -1, createdAt: -1 };

    const posts = await Post.find(filter)
      .sort(sortQuery)
      .limit(50)
      .populate("authorId", "name department batchYear role image")
      .populate("communityId", "slug name icon type")
      .lean();

    let userVotes = new Map<string, 1 | -1>();
    if (session?.user?.id && posts.length > 0) {
      const votes = await Vote.find({
        userId: session.user.id,
        targetType: "post",
        targetId: { $in: posts.map((p) => p._id) },
      }).lean();
      userVotes = new Map(
        votes.map((v) => [v.targetId.toString(), v.value])
      );
    }

    const serialized = posts.map((p) => ({
      _id: p._id.toString(),
      title: p.title,
      content: p.content,
      flair: p.flair,
      mediaUrl: p.mediaUrl ?? null,
      score: p.score,
      commentsCount: p.commentsCount,
      isPinned: p.isPinned,
      createdAt: p.createdAt,
      userVote: userVotes.get(p._id.toString()) ?? 0,
      author: p.authorId,
      community: p.communityId,
    }));

    return NextResponse.json({ posts: serialized });
  } catch (err) {
    console.error("GET /api/posts error:", err);
    return NextResponse.json(
      { error: "Failed to load posts." },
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
    const communitySlug = String(body.communitySlug ?? "").trim();
    const title = String(body.title ?? "").trim();
    const content = String(body.content ?? "").trim();
    const flair = String(body.flair ?? "Discussion").trim();
    const mediaUrl = String(body.mediaUrl ?? "").trim();

    if (!communitySlug || !title || !content) {
      return NextResponse.json(
        { error: "Sub-community, title, and content are required." },
        { status: 400 }
      );
    }

    await connectDB();
    const community = await Community.findOne({ slug: communitySlug });
    if (!community) {
      return NextResponse.json(
        { error: "Sub-community not found." },
        { status: 404 }
      );
    }

    const post = await Post.create({
      communityId: community._id,
      authorId: session.user.id,
      title,
      content,
      flair,
      mediaUrl: mediaUrl || undefined,
      score: 1,
    });

    await Vote.create({
      userId: session.user.id,
      targetId: post._id,
      targetType: "post",
      value: 1,
    });

    const populated = await Post.findById(post._id)
      .populate("authorId", "name department batchYear role image")
      .populate("communityId", "slug name icon type")
      .lean();

    return NextResponse.json(
      {
        post: {
          ...populated,
          _id: post._id.toString(),
          userVote: 1,
          author: populated?.authorId,
          community: populated?.communityId,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/posts error:", err);
    return NextResponse.json(
      { error: "Failed to create post." },
      { status: 500 }
    );
  }
}
