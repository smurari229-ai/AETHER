# AETHER Test Results — Phase 2

**Branch:** work/aether-production-hardening-2026-12-27  
**Verified source commit:** 3854ba1b5ffbdab66bbb11db4bd116b327f417a9  
**Lockfile commit:** 6005d4cc5a14490ba2a83b8299a2088b74dbb934

## GitHub Actions

- Run #106 (push): SUCCESS.
- Run #107 (pull_request): SUCCESS.

| Check | Status | Evidence |
|---|---|---|
| Generate real npm lockfile | PASS | npm install --package-lock-only --ignore-scripts completed; generated file committed as package-lock.json. |
| Clean install | PASS | npm ci completed successfully using the generated lockfile. |
| TypeScript | PASS | npm run lint / tsc --noEmit completed. |
| Unit tests | PASS | 16 tests passed, 0 failed. |
| Production dependency audit | PASS | npm audit --omit=dev: 0 vulnerabilities. |
| Production build | PASS | npm run build completed successfully. |
| Vercel feature preview | PARTIAL | Preview deployments are created; latest lockfile commit deployment status must be checked separately. |
| Neon migration 003 | PASS | Additive rate-limit migration applied and migration ledger verified in prior phase. |
| PostgreSQL atomic counter | PASS | Synthetic test returned 1 then 2; test row was removed within the same test transaction. |

## Unit test coverage

- Valid EdDSA Neon-style JWT.
- Invalid signature / untrusted key.
- Wrong issuer.
- Wrong audience.
- Expired token.
- Overlong subject.
- Bearer token extraction.
- Missing/malformed authorization header.
- Gemini quota/error normalization.
- Request IP extraction, UTF-8 request sizing and opaque rate-limit bucket hashing.

## Tests still NOT_RUN or BLOCKED

| Test | Status | Reason |
|---|---|---|
| Real Neon signup/login/logout/session refresh | BLOCKED | Requires a dedicated browser test account. |
| Real Neon-issued access token | NOT_RUN | Local JWKS cryptographic tests are not a substitute for a live Neon session. |
| Two-user cross-account isolation | BLOCKED | Requires two independent test users. |
| Chat persistence save/reload | NOT_RUN | No authenticated browser journey executed. |
| Deployed API 401/413/429 smoke tests | NOT_RUN | Requires authenticated route-level test access. |
| Live Gemini generation | BLOCKED | Key validity, model availability and quota are unknown; no live request was made. |
| Concurrent multi-instance rate-limit test | NOT_RUN | SQL atomicity smoke test passed; distributed load test not run. |
| Android/mobile/accessibility | NOT_RUN | No device/browser automation executed. |
| Dynamic OWASP/penetration scan | NOT_RUN | No dynamic scanner was executed. |

## Runtime log evidence

- Vercel last-30-minute preview error/fatal query: no matching records.
- The 24-hour log query exceeded Hobby plan retention. No claim is made about the full 24-hour period.
- A lack of matching logs does not prove API routes were exercised.

## Earlier CI failures and fixes

- Auth unit-test run failed because the Bearer parser regex was over-escaped.
- The parser was corrected in commit 3854ba1b; runs #106 and #107 then passed all 16 tests.
- Earlier TypeScript and Gemini import errors were fixed in previous commits.

## Release decision

CI and unit-test gates pass. Full production acceptance does not pass because live auth, two-user isolation, deployed API smoke tests, live Gemini, mobile QA and dynamic security testing remain open.
