import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminSession, isSuperAdminEmail } from "@/lib/admin";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

async function AdminContent() {
  await connection();
  const session = await auth();

  if (!isAdminSession(session) || !session?.user?.id) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] p-4">
        <div className="max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-zinc-900">Admin Access Only</h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Sign in with an authorized JMIT admin account to access the
            administration console.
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

  return (
    <AdminDashboardClient
      actorId={session.user.id}
      adminEmail={session.user.email || ""}
      isSuperAdmin={isSuperAdminEmail(session.user.email)}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#f5f5f5] text-sm text-zinc-500">
          Loading admin console...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
