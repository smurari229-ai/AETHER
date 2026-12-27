# AETHER Blocked Items — Phase 2

| ID | Severity | Status | Required action |
|---|---|---|---|
| B-01 | HIGH | FIXED | Shared PostgreSQL rate limiting, IP/user buckets, daily AI caps, and request-size guards implemented. Neon migration 003 applied; atomic SQL smoke test passed. |
| B-02 | HIGH | BLOCKED | Real Gemini API smoke test not performed; confirm API key, model availability and quota using a safe test request. |
| B-03 | HIGH | BLOCKED | Auth signup/login/logout/session-refresh E2E requires a dedicated browser test account. |
| B-04 | HIGH | BLOCKED | Two-user data-isolation test requires two dedicated test accounts. |
| B-05 | MEDIUM | PASS | Feature-branch Vercel preview is READY at commit `f8f5ea7`. |
| B-06 | MEDIUM | PASS | CI executed install, TypeScript, 8 unit tests, dependency audit and production build successfully. |
| B-07 | MEDIUM | NOT_RUN | Lockfile is still missing. Generate and commit package-lock.json before switching CI to `npm ci`. |
| B-08 | MEDIUM | NEEDS_APPROVAL | Real computer-control/external integrations need product scope, least-privilege credentials and explicit confirmation gates. |
| B-09 | LOW | NOT_RUN | Android/mobile/accessibility QA requires browser/device test execution. |
| B-10 | HIGH | NOT_RUN | Authenticated deployed API smoke tests for 429/413, chat persistence and unauthorized access remain outstanding. |
| B-11 | HIGH | NOT_RUN | Dynamic OWASP/penetration scan has not been executed. |
| B-12 | MEDIUM | NEEDS_APPROVAL | Production merge/deployment and public-domain protection policy require owner review. |

## Verification notes

- Latest verified commit: `f8f5ea799694ce509394696828d68667f1f81f3e`.
- GitHub Actions run #81 and #82 completed successfully.
- Vercel preview deployment `dpl_FwZZojfAoMEsFgfVFd2NWzao97ic` is READY.
- No production data was deleted or reset. Migration 003 only adds a table, index and migration-ledger record.
- No secrets were decrypted or copied into reports.
- Draft PR #1 remains unmerged.
