# AETHER Blocked Items — Phase 2

| ID | Severity | Status | Required action |
|---|---|---|---|
| B-01 | HIGH | PASS | Shared PostgreSQL rate limiting, IP/user buckets, daily AI caps, request-size guards and stale-bucket cleanup implemented. Migration 003 and atomic counter smoke test verified. |
| B-02 | HIGH | BLOCKED | Live Gemini request not performed. Confirm server-side key, model availability and quota; then run one safe test. |
| B-03 | HIGH | BLOCKED | Real Neon signup/login/logout/session-refresh E2E needs a dedicated browser test account. |
| B-04 | HIGH | BLOCKED | Cross-account isolation needs two independent test users and authenticated read/write attempts. |
| B-05 | MEDIUM | PARTIAL | Feature-branch Vercel preview is created automatically; latest lockfile commit deployment status still needs final READY confirmation. |
| B-06 | MEDIUM | PASS | GitHub Actions #106 and #107 passed: lockfile generation, npm ci, TypeScript, 16 unit tests, production dependency audit and build. |
| B-07 | MEDIUM | PASS | Real package-lock.json generated and committed as 6005d4cc5a14490ba2a83b8299a2088b74dbb934; npm ci passed against the generated lockfile in CI. |
| B-08 | MEDIUM | NEEDS_APPROVAL | Real computer-control/external integrations require defined scope, least-privilege credentials and explicit confirmation gates. Current agent is planning-only; device tools are simulations. |
| B-09 | LOW | NOT_RUN | Android/mobile/accessibility QA requires device/browser test execution. |
| B-10 | HIGH | NOT_RUN | Authenticated deployed API smoke tests for 401/413/429 and chat persistence remain outstanding. |
| B-11 | HIGH | NOT_RUN | Dynamic OWASP/penetration scan has not been executed. |
| B-12 | MEDIUM | NEEDS_APPROVAL | Production merge/deployment and public-domain protection policy require owner review. |

## Verification notes

- Source code tested: 3854ba1b5ffbdab66bbb11db4bd116b327f417a9.
- Lockfile commit: 6005d4cc5a14490ba2a83b8299a2088b74dbb934.
- GitHub Actions run #106 (push) and #107 (pull_request): SUCCESS.
- Unit tests: 16/16 PASS.
- npm ci: PASS; production dependency audit: 0 vulnerabilities; production build: PASS.
- No production data was reset or deleted.
- Draft PR #1 remains open, draft and unmerged.
