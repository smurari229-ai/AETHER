# AETHER Test Results — Phase 2

**Audited ref:** `work/aether-production-hardening-2026-12-27`  
**Latest verified code commit:** `bdabbb5cc3379f9d5d82ce3e716f4b723d946bac`  
**GitHub Actions:** Runs #91 (push) and #92 (pull_request) completed successfully on `bdabbb5`; the feature-branch Vercel preview is READY on the immediately preceding code commit `f8f5ea7`.

| Check | Status | Evidence |
|---|---|---|
| Dependency installation | PASS | GitHub Actions Node 22: `npm install`, 219 packages added. |
| TypeScript | PASS | `npm run lint` / `tsc --noEmit` completed successfully. |
| Unit tests | PASS | `npm test`: 8 tests, 8 pass, 0 fail. |
| Dependency audit | PASS | `npm audit --omit=dev`: 0 vulnerabilities. |
| Production build | PASS | `npm run build`: Vite build succeeded. |
| Vercel feature-branch preview | PASS | Deployment `dpl_FwZZojfAoMEsFgfVFd2NWzao97ic` READY for commit `f8f5ea7`; latest branch commit `bdabbb5` is docs-only after that deployment. |
| Neon migration 003 | PASS | Additive migration created rate-limit table and migration ledger version 003. |
| Rate-limit SQL atomicity smoke test | PASS | Synthetic bucket counter returned 1 then 2; test row cleaned up in same transaction. |
| Auth signup/login/logout E2E | NOT_RUN | Requires browser session and dedicated test user. |
| Two-user authorization isolation | NOT_RUN | Requires two test accounts and live session tokens. |
| App chat save/reload journey | NOT_RUN | DB read/write API flow not exercised with a browser session. |
| API 429/413 deployed smoke tests | NOT_RUN | Requires valid auth token for protected routes. |
| Gemini live API | BLOCKED | No live request performed; key validity, model availability and quota remain unverified. |
| Android/accessibility tests | NOT_RUN | No device/browser automation executed. |
| Dynamic OWASP/penetration scan | NOT_RUN | Static review and unit tests only. |
| Deterministic `npm ci` | FAIL | No package-lock.json is committed; CI currently uses `npm install`. |

## Earlier CI failures and fixes

- Run #71 failed TypeScript because a literal escaped newline was accidentally inserted in `api/_lib/db.ts`.
- Run #78 failed TypeScript because `normalizeGeminiError` was not imported in `api/jarvis.ts`.
- Both defects were corrected. Runs #81/#82 on `f8f5ea7` and #91/#92 on `bdabbb5` completed successfully.

## Build output observation

The Vite bundle is approximately 504.37 kB minified JavaScript (152.46 kB gzip) and 42.56 kB CSS (8.07 kB gzip). Vite reports a chunk-size warning above 500 kB; no code splitting change was made in this security-focused phase.

## Runtime logs

Vercel preview runtime error query for the last 30 minutes returned no logs matching error/fatal. This is not proof that authenticated API routes were exercised.

## Commands executed by CI

```bash
npm install
npm run lint
npm test
npm audit --omit=dev
npm run build
```

All five commands completed successfully on the latest verified code commit. `npm ci` was not run because the repository has no lockfile.
