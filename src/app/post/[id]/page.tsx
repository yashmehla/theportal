import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { getAllowedEmailDomain } from "@/lib/domain";
import { ThreadPageClient } from "@/components/ThreadPageClient";
import type { SessionUser } from "@/types/portal";

async function ThreadContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, session] = await Promise.all([params, auth()]);
  const googleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
  );
  const allowedDomain = getAllowedEmailDomain();

  const user: SessionUser | null = session?.user?.id
    ? {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        department: (session.user as unknown as SessionUser).department,
        batchYear: (session.user as unknown as SessionUser).batchYear,
        role: (session.user as unknown as SessionUser).role,
        emailVerified: (session.user as unknown as SessionUser).emailVerified,
      }
    : null;

  return (
    <ThreadPageClient
      postId={id}
      user={user}
      googleEnabled={googleEnabled}
      allowedDomain={allowedDomain}
    />
  );
}

export default function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#f5f5f5] text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
          Loading post...
        </div>
      }
    >
      <ThreadContent params={params} />
    </Suspense>
  );
}
