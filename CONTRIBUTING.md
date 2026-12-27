# Contributing to The Portal

Thank you for helping improve The Portal. This guide covers local setup, branching, coding conventions, security rules, and the pull request workflow.

## Getting Started

1. Fork the repository on GitHub and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/theportal.git
   cd theportal
   ```
2. Install dependencies with Node.js 20+:
   ```bash
   npm ci
   ```
3. Copy `.env.example` to `.env.local` and configure at minimum `MONGODB_URI` and `AUTH_SECRET`. Never commit `.env.local` or any real credentials.
4. Start the local dev server:
   ```bash
   npm run dev
   ```

## Branching & Commit Conventions

- Never commit directly to `main`; open a pull request from a descriptive branch:
  - `feat/<short-name>` for new features
  - `fix/<short-name>` for bug fixes
  - `perf/<short-name>` for performance and caching improvements
  - `docs/<short-name>` for documentation updates
  - `chore/<short-name>` for maintenance, tooling, and CI changes
- Write concise imperative commit messages using Conventional Commits:
  - `feat: add space bookmarking filter`
  - `fix: narrow session user id in chat reaction route`
  - `perf: cache moderation config for 10 seconds`

## Pull Request Workflow

1. Keep PRs focused and scoped to a single logical change.
2. Run all local verification checks before pushing:
   ```bash
   npm run check
   ```
   This runs `npm run typecheck`, `npm run lint`, and `npm run build`.
3. Fill out the [PR template](.github/PULL_REQUEST_TEMPLATE.md) completely, including:
   - What changed, why, and how you tested it.
   - Any breaking changes or screenshots for UI updates (both light/dark and desktop/mobile when relevant).
   - The **AI Usage Disclosure** section (state whether AI was used, which tool/model, and which files or sections it helped with). Using AI is completely fine as long as you review, understand, and test every change you submit.
4. Ensure all GitHub Actions CI checks pass (`Typecheck, Lint, Build, Hygiene` and `PR Metadata Check`).
5. A maintainer (`CODEOWNERS`) will review and merge once checks pass.

## Code & Architecture Conventions

- **Next.js App Router Rules**: Only export valid HTTP handlers (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, etc.) from `src/app/api/**/route.ts`. Put shared helpers and constants in `src/lib/`.
- **Database Models**: Register any new Mongoose model in `src/lib/db.ts` and define compound indexes matching the queries you introduce.
- **Caching**: Use short TTL in-memory caches with explicit write invalidation for hot singleton configs (see `src/lib/site-config.ts` and `src/lib/moderation.ts`), and set appropriate `Cache-Control` headers on public read endpoints.
- **Role-Based Access Control (RBAC)**:
  - Use helpers from `src/lib/admin.ts` (`isSuperAdminEmail`, `isAdminSession`, `isModOrAdminSession`, `canManageUser`).
  - Always enforce permissions server-side inside API route handlers, never only in the UI.
  - Never weaken protections for built-in super admins or bypass `canManageUser` rank checks.
  - Log all administrative mutations via `logAdminAction`.
- **UI & Copy**: Match the existing palette (`#f5f5f5`, `#ffffff`, `#111111`, `#5c8a73`, `#d1b0b3`) and always add matching `dark:` classes for dark mode (defaulting to the user's system theme, overridable in Account Settings). Keep iOS Safari zoom prevention working cleanly and avoid unnecessary dependencies.

## Reporting Bugs or Suggesting Features

Use the GitHub Issue templates (`Bug report` and `Feature request`). For security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
