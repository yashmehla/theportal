## Summary

<!-- Describe what this PR changes and why. -->

## Related Issue

<!-- Closes #123 (or write "N/A" if not tied to an issue) -->

## Type of Change

- [ ] Bug fix (`fix:`)
- [ ] New feature (`feat:`)
- [ ] Performance or caching improvement (`perf:`)
- [ ] Documentation (`docs:`)
- [ ] Maintenance, refactor, or CI (`chore:`)

## How Was This Tested?

<!-- Describe the exact steps or commands you ran to verify your changes (desktop/mobile, dark/light mode, API checks, etc.). -->

## Breaking Changes

- [ ] No breaking changes
- [ ] Yes (explain below what breaks and how to migrate)

## AI Usage Disclosure

Please be transparent about whether AI tools were used while preparing this PR. Using AI is allowed, as long as you understand, review, and test every line you submit.

- [ ] **No** - Written entirely without AI assistance.
- [ ] **Assisted** - Used AI for brainstorming, debugging, docs, or small snippets.
- [ ] **Significantly generated** - Used AI to generate major parts of the implementation.

If AI was used, briefly share:
- **Tool / Model:** <!-- e.g. Copilot, ChatGPT, Claude, Gemini -->
- **Where it was used:** <!-- e.g. src/components/Foo.tsx, unit tests, README wording -->
- [ ] I personally reviewed, understood, and tested all AI-assisted changes.

## Checklist

- [ ] My branch follows the naming convention (`feat/...`, `fix/...`, `perf/...`, `docs/...`, `chore/...`).
- [ ] `npm run typecheck` passes with zero errors.
- [ ] `npm run lint` passes with zero errors.
- [ ] `npm run build` succeeds locally.
- [ ] No secrets, `.env.local`, or personal user data are committed.
- [ ] UI changes were checked in both light and dark modes (desktop and mobile, screenshots attached if applicable).
- [ ] Any new API route enforces auth and RBAC (`src/lib/admin.ts`) server-side and protects super admin accounts.
- [ ] Any new Mongoose model is registered in `src/lib/db.ts` with appropriate indexes.
