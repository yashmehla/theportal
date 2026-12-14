import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#111111]">
      <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-zinc-200 bg-white px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <img
            src="/portal-logo.png"
            alt="The Portal"
            className="h-10 w-10 object-contain"
          />
          <span className="text-[15px] font-bold tracking-tight text-zinc-900">
            The Portal
          </span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Feed
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <article className="rounded-lg border border-zinc-200 border-t-[3px] border-t-[#5c8a73] bg-white p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Privacy Policy
          </h1>
          <p className="mt-1 font-mono text-xs text-zinc-500">
            The Portal (portal.mxhl.in)
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-zinc-700">
            <section>
              <h2 className="font-semibold text-zinc-950">
                1. Information We Collect
              </h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  <strong>Account Information:</strong> Name, email address,
                  selected department, inferred batch year, role, verification
                  status, and a securely hashed password (passwords are never
                  stored in plain text).
                </li>
                <li>
                  <strong>Content &amp; Activity:</strong> Posts, comments,
                  votes, space memberships, and live chat messages you submit.
                </li>
                <li>
                  <strong>Moderation &amp; Safety Logs:</strong> Records of
                  automated filter hits, timeouts, bans, reports, and deleted
                  chat or post actions for platform safety.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950">
                2. How We Use Your Information
              </h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  To authenticate your account and display your name,
                  department, batch badge, and email verification status.
                </li>
                <li>To deliver spaces, feeds, and live chat rooms.</li>
                <li>
                  To enforce community rules, word filters, timeouts, and
                  moderation.
                </li>
                <li>
                  To send transactional account emails (verification, welcome,
                  and password reset emails).
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950">
                3. Cookies &amp; Browser Storage
              </h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  We use essential session cookies for authentication.
                </li>
                <li>
                  We use <code className="font-mono text-xs">sessionStorage</code>{" "}
                  to show the loading screen once per fresh browser session.
                </li>
                <li>We do not use third-party advertising trackers.</li>
              </ul>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950">
                4. Infrastructure &amp; Third-Party Services
              </h2>
              <p className="mt-1">
                We do not sell your personal data. Data is processed only by the
                infrastructure providers required to run The Portal: Vercel
                (application hosting), MongoDB Atlas (database storage), Resend
                (transactional emails), and Pusher (optional real-time chat
                delivery).
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950">
                5. Your Controls &amp; Data Deletion
              </h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  You can update your display name, department, and password at
                  any time in Account Settings.
                </li>
                <li>
                  You can delete your own posts, comments, and live chat
                  messages.
                </li>
                <li>
                  For safety and accountability, deleting a live chat message
                  wipes its text and replaces it with a &quot;Message deleted by
                  ...&quot; notice, and moderation audit logs may retain a brief
                  record of deleted items.
                </li>
                <li>
                  To request full account deletion, contact a platform
                  administrator.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950">
                6. Updates to This Policy
              </h2>
              <p className="mt-1">
                This Privacy Policy may be updated periodically, with the latest
                version published on this page.
              </p>
            </section>
          </div>

          <div className="mt-8 border-t border-zinc-100 pt-4 text-xs text-zinc-500">
            See also:{" "}
            <Link href="/terms" className="font-semibold text-[#5c8a73] hover:underline">
              Terms &amp; Conditions
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
