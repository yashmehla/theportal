# Security Policy

## Supported Versions

Only the latest code on the `main` branch deployed to production receives security fixes.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report security issues privately to the repository maintainers using GitHub Security Advisories (**Security** -> **Report a vulnerability**) or by contacting the super admins directly via campus email with:

- A clear description of the vulnerability and impact
- Steps to reproduce or proof of concept
- Any suggested remediation

## Security Model Highlights

- **Strict Role Hierarchy**: Built-in super admins (rank 4) cannot be modified, demoted, renamed, unverified, banned, deleted, or stripped of moderator status by lower-ranked users (rank 3 admins, rank 2 moderators, or below).
- **Server-Side Enforcement**: All auth, verification, moderation, read-only mode, registration lock, slow mode, and name-review rules are enforced directly inside API route handlers.
- **Audit Logging**: Sensitive admin actions (role edits, bans, deletions, configuration changes, CSV exports) are recorded in MongoDB `AuditLog`.
- **Secrets Handling**: Never commit `.env.local` or secrets. Only `.env.example` with empty or placeholder values belongs in git.
