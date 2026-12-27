import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import { isAdminSession, logAdminAction } from "@/lib/admin";
import { checkVerifiedSession } from "@/lib/verify-guard";
import { connectDB } from "@/lib/db";
import { CustomEmoji } from "@/models/CustomEmoji";

const NAME_RE = /^[a-z0-9_]{2,24}$/;
const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export async function GET() {
  try {
    await connectDB();
    const emojis = await CustomEmoji.find()
      .sort({ createdAt: -1 })
      .select("_id name imageUrl")
      .lean();

    return NextResponse.json(
      {
        emojis: emojis.map((e) => ({
          _id: e._id.toString(),
          name: e.name,
          imageUrl: e.imageUrl,
        })),
      },
      {
        headers: {
          "Cache-Control": "private, max-age=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/emojis error:", err);
    return NextResponse.json(
      { error: "Failed to load custom emojis." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const guard = checkVerifiedSession(session);
  if (guard) return guard;
  if (!session?.user?.id || !isAdminSession(session)) {
    return NextResponse.json(
      { error: "Only admins can add custom emojis." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const name = String(body.name ?? "")
      .trim()
      .toLowerCase()
      .replace(/^:+|:+$/g, "");
    const imageUrl = String(body.imageUrl ?? "").trim();

    if (!NAME_RE.test(name)) {
      return NextResponse.json(
        {
          error:
            "Emoji name must be 2 to 24 characters using lowercase letters, numbers, or underscores.",
        },
        { status: 400 }
      );
    }

    const isHttps = imageUrl.startsWith("https://") && imageUrl.length <= 2048;
    const isDataUrl =
      DATA_IMAGE_RE.test(imageUrl) && imageUrl.length <= 260_000;

    if (!isHttps && !isDataUrl) {
      return NextResponse.json(
        {
          error:
            "Provide a valid HTTPS image URL or upload an image under 180 KB.",
        },
        { status: 400 }
      );
    }

    await connectDB();
    const exists = await CustomEmoji.exists({ name });
    if (exists) {
      return NextResponse.json(
        { error: `An emoji named :${name}: already exists.` },
        { status: 409 }
      );
    }

    const created = await CustomEmoji.create({
      name,
      imageUrl,
      createdBy: new mongoose.Types.ObjectId(session.user.id),
    });

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: "CREATE_EMOJI",
      targetType: "emoji",
      targetLabel: `:${created.name}:`,
    });

    return NextResponse.json(
      {
        emoji: {
          _id: created._id.toString(),
          name: created.name,
          imageUrl: created.imageUrl,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/emojis error:", err);
    return NextResponse.json(
      { error: "Failed to create custom emoji." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAdminSession(session)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = String(body.id ?? "").trim();
    const name = String(body.name ?? "")
      .trim()
      .toLowerCase()
      .replace(/^:+|:+$/g, "");

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Emoji not found." }, { status: 404 });
    }
    if (!NAME_RE.test(name)) {
      return NextResponse.json(
        {
          error:
            "Emoji name must be 2 to 24 characters using lowercase letters, numbers, or underscores.",
        },
        { status: 400 }
      );
    }

    await connectDB();
    const conflict = await CustomEmoji.findOne({ name, _id: { $ne: id } })
      .select("_id")
      .lean();
    if (conflict) {
      return NextResponse.json(
        { error: `An emoji named :${name}: already exists.` },
        { status: 409 }
      );
    }

    const existing = await CustomEmoji.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Emoji not found." }, { status: 404 });
    }
    const oldName = existing.name;
    existing.name = name;
    await existing.save();

    await logAdminAction({
      actorId: session.user.id,
      actorEmail: session.user.email || "",
      action: "RENAME_EMOJI",
      targetType: "emoji",
      targetLabel: `:${name}:`,
      details: `:${oldName}: -> :${name}:`,
    });

    return NextResponse.json({
      emoji: {
        _id: existing._id.toString(),
        name: existing.name,
        imageUrl: existing.imageUrl,
      },
    });
  } catch (err) {
    console.error("PATCH /api/emojis error:", err);
    return NextResponse.json(
      { error: "Failed to rename custom emoji." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id || !isAdminSession(session)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") ?? "";
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json({ error: "Emoji not found." }, { status: 404 });
    }

    await connectDB();
    const removed = await CustomEmoji.findByIdAndDelete(id).lean();
    if (removed) {
      await logAdminAction({
        actorId: session.user.id,
        actorEmail: session.user.email || "",
        action: "DELETE_EMOJI",
        targetType: "emoji",
        targetLabel: `:${removed.name}:`,
      });
    }
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error("DELETE /api/emojis error:", err);
    return NextResponse.json(
      { error: "Failed to delete custom emoji." },
      { status: 500 }
    );
  }
}
