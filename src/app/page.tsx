import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/lib/auth";
import { getAllowedEmailDomain } from "@/lib/domain";
import { PortalShell } from "@/components/PortalShell";
import type { SessionUser } from "@/types/portal";

async function PortalContent() {
  await connection();
  const session = await auth();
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
    <PortalShell
      user={user}
      googleEnabled={googleEnabled}
      allowedDomain={allowedDomain}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-[#f5f5f5] text-sm text-zinc-500">
          Loading The Portal...
        </div>
      }
    >
      <PortalContent />
    </Suspense>
  );
}
