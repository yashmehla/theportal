import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { Comment } from "@/models/Comment";
import { Post } from "@/models/Post";
import { Vote } from "@/models/Vote";

export async function POST(req: Request) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const targetId = String(body.targetId ?? "");
    const targetType = body.targetType === "comment" ? "comment" : "post";
    const value = body.value === -1 ? -1 : 1;

    if (!targetId) {
      return NextResponse.json(
        { error: "targetId is required." },
        { status: 400 }
      );
    }

    await connectDB();

    const existing = await Vote.findOne({
      userId: session.user.id,
      targetId,
      targetType,
    });

    let delta = 0;
    let newVote: 1 | -1 | 0 = value;

    if (!existing) {
      await Vote.create({
        userId: session.user.id,
        targetId,
        targetType,
        value,
      });
      delta = value;
    } else if (existing.value === value) {
      await Vote.deleteOne({ _id: existing._id });
      delta = -value;
      newVote = 0;
    } else {
      existing.value = value;
      await existing.save();
      delta = value * 2;
    }

    let score = 0;
    if (targetType === "post") {
      const updated = await Post.findByIdAndUpdate(
        targetId,
        { $inc: { score: delta } },
        { new: true }
      )
        .select("score")
        .lean();
      score = updated?.score ?? 0;
    } else {
      const updated = await Comment.findByIdAndUpdate(
        targetId,
        { $inc: { score: delta } },
        { new: true }
      )
        .select("score")
        .lean();
      score = updated?.score ?? 0;
    }

    return NextResponse.json({ score, userVote: newVote });
  } catch (err) {
    console.error("POST /api/vote error:", err);
    return NextResponse.json({ error: "Failed to vote." }, { status: 500 });
  }
}
