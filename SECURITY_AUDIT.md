# AETHER Security Audit — Phase 2

**Audited branch:** work/aether-production-hardening-2026-12-27  
**Overall status: NOT_RUN for dynamic penetration coverage; release remains BLOCKED.**

## Controls implemented and statically reviewed

- Server-side JWT validation uses remote JWKS, pins EdDSA, checks issuer and audience, requires sub, exp, and iat, and bounds subject length.
- Bearer header parsing is isolated and covered by unit tests.
- Shared PostgreSQL rate limiting uses atomic upserts, hashed bucket identifiers, per-IP/per-user limits and per-user daily AI caps.
- Stale rate-limit rows are pruned in small best-effort batches.
- Rate-limit database failure returns 503 rather than silently bypassing enforcement.
- Request-body size guards are applied to Jarvis, agent-run, chat-history and token-sync endpoints.
- SQL uses parameterized values in the inspected API paths; chat history queries scope records to the authenticated internal user ID.
- Database statement and query timeouts are configured.
- Gemini calls use a 30-second timeout and normalized, non-sensitive client errors.
- Security response headers include nosniff, frame denial, strict referrer policy, HSTS and camera/geolocation restrictions.
- Server-side Gemini credentials are read from environment variables; no secret values were copied into this audit.

## Automated verification

GitHub Actions runs #106 (push) and #107 (pull_request) passed on source commit 3854ba1b5ffbdab66bbb11db4bd116b327f417a9.

- TypeScript: PASS.
- Unit tests: PASS, 16/16. Includes valid token, invalid signature, wrong issuer, wrong audience, expired token, subject bounds and bearer-header parsing.
- npm ci: PASS.
- Production dependency audit: PASS, 0 vulnerabilities.
- Production build: PASS.

## Findings still open

| ID | Severity | Status | Finding / next action |
|---|---|---|---|
| S-01 | HIGH | PARTIAL | Rate limiting is implemented; deployed concurrent and bypass tests are still NOT_RUN. |
| S-02 | HIGH | PARTIAL | JWT verifier unit tests pass; actual Neon-issued session token compatibility is NOT_RUN. |
| S-03 | HIGH | BLOCKED | Signup, login, logout, expiry and session refresh need a real dedicated browser account. |
| S-04 | HIGH | BLOCKED | Two-user cross-account read/write/delete isolation needs two test accounts. |
| S-05 | MEDIUM | NOT_RUN | Client-provided permission/device data is untrusted. Current tools are simulations only; no real integrations should be authorized from this payload. |
| S-06 | MEDIUM | NOT_RUN | Dynamic CORS, CSRF, SSRF, XSS, file-upload and prompt-injection testing has not been performed. |
| S-07 | MEDIUM | NOT_RUN | Deployed edge handling for oversized/malformed requests has not been exercised. |
| S-08 | MEDIUM | NOT_RUN | Android/mobile, keyboard and accessibility tests have not been executed. |
| S-09 | HIGH | BLOCKED | Gemini key/model/quota have not been validated with a live generation request. |

## Safe operator boundary

The agent endpoint is planning-only. Code execution, URL context and local function tools do not establish access to the user's operating system, physical devices, external accounts or production infrastructure. Keep this limitation visible in product UX.

## Deployment / secrets

- No secrets were decrypted or printed.
- No production environment variables were changed.
- No production deployment or PR merge was performed.
- Vercel runtime logs: the last-30-minute error/fatal query returned no matching records. The 24-hour query was unavailable because the Hobby plan does not retain that range; this is not evidence that the application had zero errors over 24 hours.
- Dynamic penetration testing remains NOT_RUN. Do not describe this audit as a penetration test.
