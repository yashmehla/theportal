import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import {
  isAdminSession,
  isModOrAdminSession,
  isPrimarySuperAdminEmail,
  isSuperAdminUser,
} from "@/lib/admin";
import { connectDB } from "@/lib/db";
import { Membership } from "@/models/Membership";
import { User } from "@/models/User";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

async function AdminContent() {
  await connection();
  const session = await auth();

  let isChannelMod = false;
  let actorRole = (session?.user as unknown as { role?: string })?.role;
  let actorIsSuperAdminFlag = Boolean(
    (session?.user as unknown as { isSuperAdmin?: boolean })?.isSuperAdmin
  );

  if (session?.user?.id) {
    await connectDB();
    const dbActor = await User.findById(session.user.id)
      .select("role isSuperAdmin isBanned")
      .lean();
    if (dbActor && !dbActor.isBanned) {
      actorRole = dbActor.role;
      actorIsSuperAdminFlag = Boolean(dbActor.isSuperAdmin);
    }
    if (!isModOrAdminSession(session)) {
      const m = await Membership.findOne({
        userId: session.user.id,
        role: { $in: ["mod", "admin"] },
      })
        .select("_id")
        .lean();
      isChannelMod = Boolean(m);
    }
  }

  if ((!isModOrAdminSession(session) && !isChannelMod) || !session?.user?.id) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] p-4 dark:bg-zinc-950">
        <div className="max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Moderator & Admin Access Only
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            Sign in with an authorized moderator or admin account to access this
            console.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-[#5c8a73] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4d7661]"
          >
            Return to The Portal
          </Link>
        </div>
      </div>
    );
  }

  const isPrimarySuperAdmin = isPrimarySuperAdminEmail(session.user.email);
  const isSuperAdmin = isSuperAdminUser({
    email: session.user.email,
    role: actorRole,
    isSuperAdmin: actorIsSuperAdminFlag,
  });

  return (
    <AdminDashboardClient
      actorId={session.user.id}
      adminEmail={session.user.email || ""}
      isGlobalMod={isModOrAdminSession(session)}
      isAdmin={isAdminSession(session)}
      isSuperAdmin={isSuperAdmin}
      isPrimarySuperAdmin={isPrimarySuperAdmin}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#f5f5f5] text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
          Loading admin console...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
