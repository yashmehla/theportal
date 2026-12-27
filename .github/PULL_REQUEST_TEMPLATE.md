## Summary

<!-- Describe what this PR changes and why. -->

## Type of Change

- [ ] Bug fix (`fix:`)
- [ ] New feature (`feat:`)
- [ ] Performance or caching improvement (`perf:`)
- [ ] Documentation (`docs:`)
- [ ] Maintenance, refactor, or CI (`chore:`)

## Checklist

- [ ] My branch follows the naming convention (`feat/...`, `fix/...`, `perf/...`, `docs/...`, `chore/...`).
- [ ] `npm run typecheck` passes with zero errors.
- [ ] `npm run lint` passes with zero errors.
- [ ] `npm run build` succeeds locally.
- [ ] No secrets, `.env.local`, or personal user data are committed.
- [ ] Any new API route enforces auth and RBAC (`src/lib/admin.ts`) server-side and protects super admin accounts.
- [ ] Any new Mongoose model is registered in `src/lib/db.ts` with appropriate indexes.
- [ ] Screenshots attached for UI changes (desktop and mobile, if applicable).

## Related Issue

<!-- Closes #123 -->
