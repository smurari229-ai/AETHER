# AETHER Production Readiness

**Status: BLOCKED** — do not treat the service as ready for unrestricted public production use.

## Verified infrastructure

- GitHub repository exists and is linked to Vercel project `aether`.
- Latest production deployment is READY, deployed from `main`.
- Vercel project uses Vite; SSO protection is enabled for non-custom deployment URLs. Custom domains are outside that SSO protection scope.
- Neon `aether-db` default branch is READY on PostgreSQL 17.
- Neon schema contains the expected AETHER persistence tables and both migration records.
- Existing data is present in account, conversation, and message tables.

## Release blockers

1. Add durable per-user and per-IP AI API rate limiting/usage budgets.
2. Verify Neon JWT issuer and signing algorithm using a real test session.
3. Complete signup/login/logout/session-refresh and two-user data-isolation tests.
4. Execute real database save/reload/restore using a test account.
5. Execute Gemini request with confirmed model availability and quota.
6. Add test framework, API tests, auth tests, and CI enforcement.
7. Add lockfile and use deterministic install in CI.
8. Run mobile, accessibility, security, and production route checks.
9. Decide whether deployment protection on custom domains is appropriate for the intended public launch; current project settings show SSO protection does not cover custom domains.
10. Deploy and verify the audited branch via a preview before considering any merge.

## Readiness score

**Not yet scored.** A defensible percentage requires the agreed checklist weights and completed verification evidence. A READY Vercel deployment and a present database schema are not sufficient to infer overall production readiness.

## Current branch

`work/aether-production-hardening-2026-12-27` — audit artifacts only; no merge to `main`.
