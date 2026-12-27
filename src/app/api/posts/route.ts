import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { enforceModeration } from "@/lib/moderation";
import { getPublicSiteConfig } from "@/lib/site-config";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function GET(req: Request) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const communitySlug = searchParams.get("community")?.trim() || "all";
    const sort = searchParams.get("sort")?.trim() || "hot";
    const flair = searchParams.get("flair")?.trim() || "";
    const q = searchParams.get("q")?.trim() || "";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const PAGE_SIZE = 25;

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

    const rawPosts = await Post.find(filter)
      .sort(sortQuery)
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE + 1)
      .populate(
        "authorId",
        "name department batchYear role image emailVerified"
      )
      .populate("communityId", "slug name icon type")
      .lean();

    const hasMore = rawPosts.length > PAGE_SIZE;
    const posts = rawPosts.slice(0, PAGE_SIZE);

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
      isPinned: Boolean(p.isPinned),
      isLocked: Boolean(p.isLocked),
      createdAt: p.createdAt,
      userVote: userVotes.get(p._id.toString()) ?? 0,
      author: p.authorId,
      community: p.communityId,
    }));

    return NextResponse.json({ posts: serialized, hasMore, page });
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
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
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
    const siteConfig = await getPublicSiteConfig();
    if (siteConfig.readOnlyMode && !isAdminSession(session)) {
      return NextResponse.json(
        { error: siteConfig.readOnlyMessage || "Portal is in read-only mode." },
        { status: 503 }
      );
    }

    const community = await Community.findOne({ slug: communitySlug });
    if (!community) {
      return NextResponse.json(
        { error: "Sub-community not found." },
        { status: 404 }
      );
    }

    if (community.isPostLocked && !isAdminSession(session)) {
      return NextResponse.json(
        { error: "Posting is currently locked in this space." },
        { status: 403 }
      );
    }

    if (!isAdminSession(session)) {
      const membership = await Membership.findOne({
        userId: session.user.id,
        communityId: community._id,
      })
        .select("_id")
        .lean();
      if (!membership) {
        return NextResponse.json(
          { error: "Join this space before creating a post in it." },
          { status: 403 }
        );
      }
    }

    const modResult = await enforceModeration({
      userId: session.user.id,
      userEmail: session.user.email || "",
      texts: [title, content],
      targetType: "post",
    });
    if (!modResult.allowed) {
      return NextResponse.json(
        { error: modResult.error },
        { status: modResult.status ?? 403 }
      );
    }
    const [cleanTitle, cleanContent] = modResult.censoredTexts;

    const post = await Post.create({
      communityId: community._id,
      authorId: session.user.id,
      title: cleanTitle,
      content: cleanContent,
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
      .populate(
        "authorId",
        "name department batchYear role image emailVerified"
      )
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
