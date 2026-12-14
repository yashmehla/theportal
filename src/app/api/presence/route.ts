import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export const ONLINE_WINDOW_MS = 90 * 1000;

export function isUserOnline(lastActiveAt?: Date | string | null): boolean {
  if (!lastActiveAt) return false;
  const ts =
    lastActiveAt instanceof Date
      ? lastActiveAt.getTime()
      : new Date(lastActiveAt).getTime();
  return !Number.isNaN(ts) && Date.now() - ts <= ONLINE_WINDOW_MS;
}

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    await connectDB();
    await User.updateOne(
      { _id: session.user.id },
      { $set: { lastActiveAt: new Date() } }
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
