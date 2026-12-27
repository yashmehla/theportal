import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession, logAdminAction } from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { ChatMessage } from "@/models/ChatMessage";
import { Comment } from "@/models/Comment";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";
import { Post } from "@/models/Post";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const { slug } = await context.params;
    const body = await req.json();
    const updates: Record<string, unknown> = {};

    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    }
    if (typeof body.description === "string" && body.description.trim()) {
      updates.description = body.description.trim();
    }
    if (["college", "department", "year", "club"].includes(body.type)) {
      updates.type = body.type;
    }
    if (Array.isArray(body.flairs)) {
      updates.flairs = body.flairs
        .map((f: unknown) => String(f).trim())
        .filter(Boolean);
    }
    if (typeof body.isChatLocked === "boolean") {
      updates.isChatLocked = body.isChatLocked;
    }
    if (typeof body.isPostLocked === "boolean") {
      updates.isPostLocked = body.isPostLocked;
    }
    if (
      typeof body.slowModeSeconds === "number" &&
      body.slowModeSeconds >= 0 &&
      body.slowModeSeconds <= 120
    ) {
      updates.slowModeSeconds = Math.floor(body.slowModeSeconds);
    }

    await connectDB();
    const community = await Community.findOneAndUpdate(
      { slug },
      { $set: updates },
      { new: true }
    ).lean();

    if (!community) {
      return NextResponse.json({ error: "Space not found." }, { status: 404 });
    }

    if (session?.user?.id) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail: session.user.email || "",
        action: "UPDATE_SPACE",
        targetType: "space",
        targetLabel: `::${slug}`,
        details: Object.entries(updates)
          .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join("|") : v}`)
          .join(", ")
          .slice(0, 200),
      });
    }

    return NextResponse.json({ community });
  } catch (err) {
    console.error("PATCH /api/communities/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to update space." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!isAdminSession(session)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const { slug } = await context.params;
    await connectDB();

    const community = await Community.findOne({ slug });
    if (!community) {
      return NextResponse.json({ error: "Space not found." }, { status: 404 });
    }

    const postIds = await Post.find({ communityId: community._id })
      .select("_id")
      .lean();
    const ids = postIds.map((p) => p._id);

    await Promise.all([
      Comment.deleteMany({ postId: { $in: ids } }),
      Post.deleteMany({ communityId: community._id }),
      Membership.deleteMany({ communityId: community._id }),
      ChatMessage.deleteMany({ communityId: community._id }),
      Community.deleteOne({ _id: community._id }),
    ]);

    if (session?.user?.id) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail: session.user.email || "",
        action: "DELETE_SPACE",
        targetType: "space",
        targetLabel: `::${slug}`,
        details: `deleted ${ids.length} posts`,
      });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("DELETE /api/communities/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to delete space." },
      { status: 500 }
    );
  }
}
