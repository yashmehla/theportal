import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { Community } from "@/models/Community";
import { Membership } from "@/models/Membership";

export async function POST(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    await connectDB();

    const community = await Community.findOne({ slug });
    if (!community) {
      return NextResponse.json(
        { error: "Sub-community not found." },
        { status: 404 }
      );
    }

    const existing = await Membership.findOne({
      userId: session.user.id,
      communityId: community._id,
    });

    let joined = false;
    if (existing) {
      await Membership.deleteOne({ _id: existing._id });
      await Community.updateOne(
        { _id: community._id, memberCount: { $gt: 0 } },
        { $inc: { memberCount: -1 } }
      );
      joined = false;
    } else {
      await Membership.create({
        userId: session.user.id,
        communityId: community._id,
        role: "member",
      });
      await Community.updateOne(
        { _id: community._id },
        { $inc: { memberCount: 1 } }
      );
      joined = true;
    }

    const updated = await Community.findById(community._id)
      .select("memberCount")
      .lean();

    return NextResponse.json({
      joined,
      memberCount: updated?.memberCount ?? community.memberCount,
    });
  } catch (err) {
    console.error("POST /api/communities/[slug]/join error:", err);
    return NextResponse.json(
      { error: "Failed to update membership." },
      { status: 500 }
    );
  }
}
