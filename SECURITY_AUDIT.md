# AETHER Security Audit

**Audited ref:** `work/aether-production-hardening-2026-12-27`  
**Status:** NOT_RUN — static review only; penetration testing and live session tests remain outstanding.

| ID | Severity | Status | File | Finding / evidence | Remediation |
|---|---|---|---|---|---|
| S-01 | HIGH | FIXED | `api/jarvis.ts`, `api/agent/run.ts` | No request rate limiter or per-account AI quota is visible. Authenticated accounts can repeatedly invoke potentially billable Gemini calls. | Add shared, durable per-user/IP throttling and usage caps; use a shared store or provider firewall, not process-local memory. |
| S-02 | HIGH | FIXED | `api/_lib/auth.ts` | JWT verification pins `EdDSA` and sets issuer to URL origin. Actual token issuer/algorithm has not been confirmed against a real Neon session. | Test a real session token without logging it; configure issuer and accepted algorithms from Neon documentation/discovery. |
| S-03 | HIGH | NOT_RUN | `src/components/AuthGate.tsx`, `api/_lib/auth.ts` | Session persistence, expiry, refresh, logout invalidation, and unauthorized access were not exercised end-to-end. | Run browser tests with dedicated test accounts and expired/invalid tokens. |
| S-04 | MEDIUM | NOT_RUN | `api/chat/history.ts`, `api/_lib/db.ts` | SQL statements are parameterized and queries scope conversation/message access by authenticated database user ID. Cross-user isolation has not been adversarially tested. | Add two-user API integration tests for GET and PUT. |
| S-05 | MEDIUM | NOT_RUN | `api/jarvis.ts` | Request-provided permission/device data is client-controlled. Current tools are documented as browser simulations; this must never authorize real-world actions. | Derive all real-tool permissions server-side and require explicit confirmation for sensitive actions. |
| S-06 | LOW | FAIL | Vercel project environment configuration | Public Neon Auth URLs are stored as plain variables and the provider marks them with a readable-secret warning. These are issuer/JWKS/public client URLs, not credentials; nevertheless they should be treated as public config and labelled accordingly. | Keep actual credentials only in sensitive variables; no need to rotate public URLs solely for being readable. |
| S-07 | MEDIUM | NOT_RUN | `api/jarvis.ts` | Attachment MIME and encoded-size checks exist, but malformed/unsupported attachment behavior and body-size limits have not been tested at the deployed edge. | Add negative API tests and enforce request-body limits before parsing. |
| S-08 | MEDIUM | NOT_RUN | All API routes | OWASP checks for CORS, security headers, CSRF relevance, SSRF, XSS, and prompt injection have not been performed dynamically. | Add automated security tests and review deployed response headers/origin policy. |

## Positive controls observed

- Server-side JWT verification uses JWKS and requires `sub`, `exp`, and `iat`.
- Database queries shown use positional parameters rather than SQL string interpolation.
- Chat history queries scope records by the authenticated user's internal ID.
- AI endpoints set `Cache-Control: no-store`.
- Gemini credentials are read from server environment variables; no key value was read or printed during this audit.
- The task planner prompt explicitly disclaims external execution and device/shell access.

## Secret handling

No environment-variable secret values were decrypted or copied into this report. Vercel environment variable names and targets were inspected only.


## Phase 2 remediation update

- Shared PostgreSQL-backed IP/user rate limiting is implemented for `/api/jarvis`, `/api/agent/run`, `/api/chat/history`, and `/api/tokens/sync`. AI routes also enforce per-user daily caps. The rate limiter fails closed with HTTP 503 if its shared DB table is unavailable; it does not silently fall back to per-instance memory.
- Request-body limits are enforced before route processing.
- Neon Managed Auth validation now checks the documented origin for both `iss` and `aud`, and accepts only EdDSA. Real session tests remain NOT_RUN.
- Added global response headers: nosniff, frame denial, strict referrer policy, HSTS, and camera/geolocation restrictions. Microphone permission remains available.
- Added 30-second Gemini timeout and provider-error normalization; no provider error details or credentials are returned to clients.
- Remaining dynamic OWASP checks, cross-account tests, and mobile tests remain NOT_RUN.


## Final Phase 2 verification

- Shared DB rate limiter is deployed to the feature-branch preview and its SQL atomic upsert was smoke-tested against Neon using a synthetic key. The migration is additive; no user data was changed.
- API unit tests and TypeScript passed in CI; 8/8 unit tests passed. `npm audit --omit=dev` found 0 vulnerabilities.
- HTTP security headers and request-size guards are configured. Runtime API 429/413 tests remain NOT_RUN.
- Auth issuer/audience validation follows Neon Managed Auth's documented origin values and EdDSA algorithm. Real user token and cross-account tests remain NOT_RUN.
- No dynamic OWASP scan was executed. No claim of full penetration-test coverage is made.
