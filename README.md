# The Portal: Campus Community & Forum

Full-stack **Next.js 16** campus community platform built with **MongoDB**, **NextAuth v5**, **Pusher Channels**, and **Resend**. Designed for fast mobile and desktop use across departments, batches, clubs, live chat rooms, direct messages, and administrative governance.

## Key Features

- **Spaces & Threaded Discussions**: Browse campus spaces by category (`college`, `department`, `year`, `club`), create tagged posts with cursor/page pagination, upvote/downvote, and discuss inside nested comment threads.
- **Real-Time Live Chat & Direct Messages**: Discord-style replies, Apple-styled and admin-only custom emojis, reactions, typing indicators, online/offline presence dots, mobile long-press/tap action sheets, swipe gestures, server-side unread tracking, and message reporting.
- **Authentication & Identity Safety**: Email/password and optional Google OAuth via NextAuth v5, optional campus domain restriction (`ALLOWED_EMAIL_DOMAIN`), automatic batch-year inference from campus emails, first-name/email prefix validation at registration, email verification and password reset via Resend, and admin-reviewed display name changes.
- **Admin Command Console (`/admin`)**:
  - 14-day interactive SVG activity analytics, KPIs, department/batch breakdowns, and verification rate tracking.
  - Paginated User Directory with slide-over User Dossier (activity, memberships, direct rename, manual verify/unverify, custom timeouts, strike resets, ban/unban, account deletion, CSV export).
  - Unified Content Moderator (Posts, Comments, Live Chat) with search, space filter, bulk pin/lock/move/delete, and real-time chat purge broadcast.
  - Report Queue (bulk actions and one-click delete + timeout), Name Reviews (with email prefix match indicators), AutoMod & Live Filter Tester, Spaces Manager (chat/post locks, slow mode, channel mods), Custom Emoji Studio, Site Controls (announcement banner, read-only maintenance mode, registration lock, global slow mode), Audit Log (with CSV export), and System Health diagnostics.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS v4, Lucide Icons, Plus Jakarta Sans & JetBrains Mono |
| Auth | NextAuth v5 (`next-auth`), `bcryptjs` |
| Database | MongoDB + Mongoose |
| Real-Time | Pusher Channels (`pusher`, `pusher-js`) with automatic polling fallback |
| Email | Resend |

## Role Hierarchy

The portal enforces strict rank checks on the server (`src/lib/admin.ts`):

| Rank | Role | Permissions |
| --- | --- | --- |
| 5 | Primary Super Admin | Built-in founder account; immutable and can promote or remove delegated Super Admins, Admins, and all lower roles. |
| 4 | Super Admin | Delegated by Primary Super Admin; can manage Admins, Moderators, Faculty, and Students, and bypasses auto-timeout strikes. |
| 3 | Admin | Spaces, custom emojis, site controls, name reviews, user bans/roles (strictly below rank 3), CSV exports, full moderation. |
| 2 | Moderator | Global reports, content moderation, AutoMod filter settings, timeouts, user dossier (read + timeout/reset strikes), audit log. |
| 1 | Channel Moderator / Faculty | Scoped report access in assigned spaces (channel mod) or faculty badge. |
| 0 | Student | Forum posts, comments, voting, live chat, direct messages, name change requests. |

## Local Development

1. Clone and install dependencies:
   ```bash
   git clone https://github.com/yashmehla/theportal.git
   cd theportal
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `MONGODB_URI` and `AUTH_SECRET` (required). Optional integrations (Google OAuth, Pusher, Resend) gracefully degrade when omitted.
3. Run the development server:
   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run typecheck` | Run TypeScript strict type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run build` | Build the production Next.js bundle |
| `npm run check` | Run `typecheck`, `lint`, and `build` sequentially |

## Project Layout

```text
src/
  app/
    admin/                Admin Command Console page
    api/                  Route handlers (auth, posts, chat, dm, admin, site-config)
    post/[id]/            Dedicated thread page
    privacy/, terms/      Legal pages
  components/
    admin/                Modular admin views, charts, command palette, types
    *.tsx                 Portal shell, chat, DMs, auth & profile modals
  lib/                    Auth, DB pool, admin RBAC, caching, moderation, email, pusher
  models/                 Mongoose schemas and compound indexes
  types/                  Shared DTO TypeScript interfaces
```

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) before opening a pull request.
