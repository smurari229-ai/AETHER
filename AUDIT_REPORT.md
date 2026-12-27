# AETHER Repository Audit

**Audit date:** 2026-12-27  
**Repository:** `smurari229-ai/AETHER`  
**Audited ref:** `work/aether-production-hardening-2026-12-27`  
**Scope:** Static source/configuration review plus read-only Neon and Vercel account inspection. No production data was modified.

## Executive result

**Overall status: NOT_RUN** — this is an initial evidence-backed audit snapshot, not a production sign-off. The codebase contains a Vite/React frontend, Vercel API routes, Neon Managed Auth/JWKS verification, Neon Postgres persistence, and Gemini Interactions API integration. Several production controls and end-to-end checks remain incomplete.

## Verified architecture

- React 19 + Vite 8 + TypeScript; Vercel project framework is Vite.
- Server API routes exist at `api/jarvis.ts`, `api/agent/run.ts`, `api/chat/history.ts`, `api/health.ts`, and `api/tokens/sync.ts`.
- Auth verification uses `jose` and configured JWKS in `api/_lib/auth.ts`.
- Database access uses `pg.Pool` in `api/_lib/db.ts`.
- Gemini requests are server-side in `api/jarvis.ts` and `api/agent/run.ts`.
- Neon project `aether-db` has a ready default `main` branch, Postgres 17, and expected AETHER tables.
- Neon migration ledger contains versions `001` and `002`.
- Read-only row counts: users 1, conversations 1, messages 1, lessons 0, settings 0, migration records 2.
- Vercel project `aether` is linked to this GitHub repository. Latest production deployment is READY on `main`; production branch is `main`.
- Vercel SSO protection is enabled for non-custom deployment URLs; the configured custom domains are not covered by that SSO protection setting.

## Findings

| ID | Severity | Status | Evidence / finding |
|---|---|---|---|
| A-01 | HIGH | FIXED | AI endpoints have no visible request rate limiting or durable abuse quota. `api/jarvis.ts`, `api/agent/run.ts`. |
| A-02 | HIGH | FIXED | Auth JWT verification hard-codes `EdDSA` and derives issuer from URL origin. Must verify actual Neon JWT issuer/algorithm with a real signed session. `api/_lib/auth.ts`. |
| A-03 | HIGH | NOT_RUN | Signup/login/logout/session refresh and cross-account isolation have not been exercised in a real browser with two test users. `src/components/AuthGate.tsx`, `src/auth.ts`. |
| A-04 | HIGH | NOT_RUN | Gemini model/key/quota have not been validated by a successful live request. `api/jarvis.ts`, `api/agent/run.ts`. |
| A-05 | MEDIUM | FIXED | No test script or checked-in automated test suite is present in `package.json`; CI only type-checks and builds. |
| A-06 | MEDIUM | FAIL | No package lockfile appears in the repository root listing; CI uses `npm install`, reducing reproducibility. |
| A-07 | MEDIUM | FAIL | Task runner is explicitly planning-only; no arbitrary shell, computer-control, deployment, or external-account execution. `api/agent/run.ts`, `README.md`. |
| A-08 | MEDIUM | FAIL | Smart-home, biometrics, and local tools are browser simulations, not real device integrations. `README.md`, `api/jarvis.ts`. |
| A-09 | MEDIUM | NOT_RUN | Mobile/accessibility/browser journey testing not executed. |
| A-10 | LOW | NOT_RUN | Bundle-size, latency, and query-plan baselines not collected. |

## Safe capability boundary

AETHER is currently an authenticated AI chat/workspace with limited local simulations and a task-planning endpoint. It is **not** a general-purpose autonomous computer operator.

## Verification still required

See `TEST_RESULTS.md`, `SECURITY_AUDIT.md`, `PRODUCTION_READINESS.md`, and `BLOCKED_ITEMS.md`. No tests are marked PASS unless actually executed.


## Phase 2 implementation update

- Added PostgreSQL-backed atomic per-IP/per-user rate limiting with per-day AI budgets for Gemini and task planning. Migration `003_shared_rate_limits.sql` was applied additively to the Neon default branch; no existing rows were modified or deleted.
- Added request body size guards to the four requested API routes.
- Corrected Neon Managed Auth validation to check both issuer and audience against the Auth URL origin, with EdDSA verification. This matches Neon Managed Auth guidance; real browser token tests remain NOT_RUN.
- Added 30-second Gemini request timeouts and safe quota/auth/timeout error normalization. Live Gemini request remains BLOCKED pending confirmed key and quota.
- Added Node test runner and deterministic unit tests for request guards and Gemini error normalization. CI verification is running in draft PR #1.
- Added baseline security headers in `vercel.json`.
- Added DB statement/query timeouts.
- The earlier CI run failed at TypeScript due to a literal newline syntax error in `api/_lib/db.ts`; that syntax was corrected in commit `74e2b600`. The new PR run must confirm the corrected head.


## Phase 2 final verification snapshot

Latest code commit `f8f5ea799694ce509394696828d68667f1f81f3e` passed GitHub Actions runs #81 and #82: dependency install, TypeScript, 8/8 unit tests, production dependency audit (0 vulnerabilities), and production build. Vercel preview deployment `dpl_FwZZojfAoMEsFgfVFd2NWzao97ic` is READY. Neon migration 003 and a synthetic atomic-counter smoke test passed.

Remaining material gaps: no committed lockfile (`npm ci` not possible), no live signup/login/logout or two-user isolation test, no authenticated route smoke tests, no real Gemini request, no mobile/accessibility automation, and no dynamic penetration scan. Production remains on main and was not changed.

**Verified release-gate coverage:** 8 of 16 equally weighted gates passed (50%). This is a gate-coverage measure, not a claim that the software is 50% feature-complete.
