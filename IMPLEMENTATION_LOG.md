# AETHER Implementation Log

## 2026-12-27 — Phase 2 final hardening

Working branch: work/aether-production-hardening-2026-12-27

### Application and security changes

- Added api/_lib/auth-verify.ts to isolate Neon-style JWT verification and Bearer-header extraction.
- Refactored api/_lib/auth.ts to use the shared verifier.
- Added 8 JWT/Bearer tests: valid signature, untrusted signature, issuer, audience, expiry, subject bounds, valid header and malformed/missing header.
- Fixed an over-escaped Bearer-header regex after CI caught it.
- Added bounded best-effort pruning of stale PostgreSQL rate-limit buckets; rows older than two days are removed in batches of up to 500 on a ten-minute per-instance schedule.
- Preserved shared atomic PostgreSQL rate limiting and fail-closed behavior.
- Generated a real package-lock.json and committed it as 6005d4cc5a14490ba2a83b8299a2088b74dbb934.
- The temporary bootstrap CI step successfully generated and committed the lockfile. It was then removed; the current CI workflow has read-only contents permission and runs npm ci directly from the committed lockfile.

### Recent commits

- 40b6b1e add isolated auth verification helper.
- a4caca5 add Neon JWT verification unit tests.
- a2c2b01 refactor auth middleware to use the helper.
- 441f659 temporary CI lockfile bootstrap workflow.
- f6bd7a5 harden invalid-subject test fixture.
- d98c446 prune expired shared rate-limit buckets.
- 3854ba1 fix Bearer token header parsing after CI failure.
- 6005d4c generated and committed package-lock.json.
- ed7690b CI switched to least-privilege npm ci using the committed lockfile.

### Latest completed CI evidence

- Run #106 (push) and #107 (pull_request) passed on source commit 3854ba1b5ffbdab66bbb11db4bd116b327f417a9.
- Lockfile generation: PASS.
- npm ci: PASS.
- TypeScript: PASS.
- Unit tests: 16/16 PASS.
- npm audit --omit=dev: 0 vulnerabilities.
- Production build: PASS.

A fresh CI run on the committed lockfile and least-privilege workflow is queued on the latest branch commit.

### Remaining owner/environment-dependent work

- Real Neon browser authentication and session lifecycle.
- Two independent test users for cross-account isolation.
- Authenticated deployed API smoke tests.
- Confirmed Gemini API key, model and quota for one safe live request.
- Mobile/accessibility and dynamic security testing.
- Production release approval.

No production merge or deployment was performed. Draft PR #1 remains open and unmerged.
