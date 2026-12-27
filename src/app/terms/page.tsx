import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#111111] dark:bg-zinc-950 dark:text-zinc-100">
      <header className="sticky top-0 z-20 flex h-[52px] items-center justify-between border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <img
            src="/portal-logo.png"
            alt="The Portal"
            className="h-10 w-10 object-contain dark:invert"
          />
          <span className="text-[15px] font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            The Portal
          </span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Feed
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <article className="rounded-lg border border-zinc-200 border-t-[3px] border-t-[#5c8a73] bg-white p-6 dark:border-zinc-800 dark:border-t-[#5c8a73] dark:bg-zinc-900 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Terms &amp; Conditions
          </h1>
          <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
            The Portal (portal.mxhl.in)
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                1. Acceptance of Terms
              </h2>
              <p className="mt-1">
                By accessing or creating an account on The Portal
                (portal.mxhl.in), you agree to these Terms &amp; Conditions. If
                you do not agree, do not use the platform.
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                2. Platform Nature
              </h2>
              <p className="mt-1">
                The Portal is an independent campus community platform for
                discussions, project showcases, academic resources, and live
                chat. Unless explicitly stated, it is not an official
                institutional portal of JMIT, and opinions expressed on the
                platform do not represent the institution or platform operators.
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                3. User Registration &amp; Account Responsibility
              </h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  Users register voluntarily and are solely responsible for all
                  activity occurring under their account.
                </li>
                <li>
                  You agree to provide accurate registration details and keep
                  your password secure.
                </li>
                <li>
                  Your graduation batch may be inferred automatically from your
                  campus email format.
                </li>
                <li>
                  Email verification is required to post, comment, vote, join
                  spaces, or use live chat.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                4. User Content &amp; No Responsibility for Individual Actions
              </h2>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  All posts, comments, links, and live chat messages are the
                  sole responsibility of the individual user who submitted them.
                </li>
                <li>
                  The Portal, its administrators, and its moderators assume no
                  responsibility or liability for the actions, conduct,
                  statements, accuracy of notes or links, or off-platform
                  interactions of any individual user.
                </li>
                <li>
                  External links shared by users are visited at your own risk.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                5. Acceptable Use, Promotions &amp; Moderation
              </h2>
              <p className="mt-1">
                You agree not to post spam, harassment, hate speech, threats,
                doxxing, impersonation, or unlawful material. To keep the
                community safe, The Portal uses automated word filtering, strike
                counters, temporary timeouts, post locking, content deletion,
                and account bans. Administrators and moderators may remove
                content or restrict accounts at their discretion, and
                moderation actions may be recorded in an internal audit log.
              </p>
              <p className="mt-2">
                The Portal may not be used for promotions, advertisements, or
                solicitations without prior permission from CodeLabs at{" "}
                <a
                  href="mailto:codelabs@jmit.ac.in"
                  className="font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]"
                >
                  codelabs@jmit.ac.in
                </a>
                . Attempts to self-promote or use the platform for personal
                gain—such as soliciting LinkedIn connections, social media
                followers, engagement farming, or referral traffic—are strictly
                prohibited.
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                6. Content Ownership &amp; License
              </h2>
              <p className="mt-1">
                You retain ownership of the content you post. By posting on The
                Portal, you grant the platform a non-exclusive license to
                display, store, and distribute your content within the platform.
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                7. Disclaimer &amp; Limitation of Liability
              </h2>
              <p className="mt-1">
                The Portal is provided on an &quot;as is&quot; and &quot;as
                available&quot; basis without warranties of any kind. To the
                fullest extent permitted by law, The Portal and its operators
                are not liable for any damages, data loss, downtime, or disputes
                arising from your use of the platform or interactions with other
                users.
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-zinc-950 dark:text-zinc-100">
                8. Changes to Terms
              </h2>
              <p className="mt-1">
                These terms may be updated from time to time. Continued use of
                The Portal after updates constitutes acceptance of the revised
                terms.
              </p>
            </section>
          </div>

          <div className="mt-8 border-t border-zinc-100 pt-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            See also:{" "}
            <Link href="/privacy" className="font-semibold text-[#5c8a73] hover:underline dark:text-[#7fb399]">
              Privacy Policy
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
