# AETHER Blocked Items

| ID | Severity | Status | Required action |
|---|---|---|---|
| B-01 | HIGH | NEEDS_APPROVAL | Introduce durable rate limiting/usage caps. This may require choosing a shared persistence mechanism and a policy for free-tier usage. |
| B-02 | HIGH | BLOCKED | Real Gemini API smoke test is not performed; key validity, model availability, and quota remain unknown. |
| B-03 | HIGH | BLOCKED | Auth end-to-end test requires dedicated test user credentials and a browser session. Do not share passwords or tokens in chat. |
| B-04 | HIGH | BLOCKED | Two-user isolation test requires two test accounts and API session tokens. |
| B-05 | MEDIUM | BLOCKED | Feature branch preview deployment was not found at audit time; Vercel needs a successful build for this branch. |
| B-06 | MEDIUM | NOT_RUN | Local install, TypeScript, production build, dependency audit, and automated tests require a project execution environment. |
| B-07 | MEDIUM | NEEDS_APPROVAL | Add a lockfile and test framework; this changes dependency/CI behavior and must be verified with the project build. |
| B-08 | MEDIUM | NEEDS_APPROVAL | Real computer-control/external integrations are not present. Any such integrations need explicit product scope, least-privilege credentials, and confirmation gates. |
| B-09 | LOW | NOT_RUN | Android/mobile/accessibility QA requires browser/device test execution. |

## Safety notes

No production database writes or destructive operations were performed. No secrets were decrypted or included in this report. No changes were made to `main`.
