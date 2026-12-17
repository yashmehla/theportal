# CodeLABS Portal — Real-Time Campus Community & Forum

Full-stack **Next.js 16** community forum, live chat, and moderation platform built with **MongoDB**, **NextAuth v5**, **Pusher**, and **Resend**.

---

## Key Features

- **Threaded Discussions & Voting (`Post`, `Comment`, `Vote`):** Create posts with domain tags, upvote/downvote, and inspect nested thread views (`ThreadModal`, `ThreadPageClient`).
- **Real-Time Live Chat & Direct Messages (`LiveChatPanel`, `DirectMessagesPanel`):** Instant messaging powered by **Pusher** (`pusher` / `pusher-js`) with custom community emojis (`CustomEmoji`) and chat reporting (`ChatReport`).
- **Communities, Profiles & Verification:**
  - Community memberships (`Community`, `Membership`), batch-year & domain metadata, verified user badges (`VerifiedBadge`), and moderated name-change requests (`NameChangeRequest`).
  - Email verification & password reset flows via **Resend** and `bcryptjs` hashing (`NextAuth v5`).
- **Admin Moderation & Audit Trail (`AdminDashboardClient`, `ModerationConfig`, `AuditLog`):** Configurable moderation rules and logged administrative actions.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Framework** | Next.js 16, React 19, TypeScript, Tailwind CSS v4 |
| **Auth** | NextAuth v5 (`next-auth`), `bcryptjs` |
| **Database** | MongoDB + Mongoose |
| **Real-Time** | Pusher Channels (`pusher`, `pusher-js`) |
| **Email** | Resend |

---

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```
