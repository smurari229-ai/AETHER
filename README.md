# AETHER

AETHER is a browser-based AI command workspace built with React, Vite, TypeScript, Vercel Functions, Neon Managed Authentication, and Neon Postgres.

## Production architecture

- **Web app:** React + Vite, deployed on Vercel.
- **API:** Vercel Node.js Functions under `/api/*`.
- **Authentication:** Neon Managed Auth email sign-up/sign-in. The browser obtains a session token; server routes verify its JWT against the configured Neon JWKS endpoint.
- **Database:** Neon Postgres. Authenticated chat conversations and messages are stored per account.
- **AI:** Google Gen AI SDK using Gemini Interactions API. The default model is `gemini-helium`; override with `GEMINI_MODEL`.
- **Region:** Vercel functions are configured for Mumbai (`bom1`).

## Current capabilities

- Hindi, Roman Hinglish, and English chat.
- Voice input/output where the browser supports the required APIs and permissions.
- Image and PDF attachments (server request size is limited).
- Code drafting workspace and task-planning panel.
- Browser-local simulated smart-home controls, simulated biometrics, local settings, and permission-gated demo actions.
- Authenticated chat history persisted in Neon, with browser-local fallback where available.
- Health endpoint: `/api/health`.

## Important capability boundaries

AETHER is an AI assistant workspace, **not yet an unrestricted autonomous computer operator**.

- Smart-home devices, environmental readings, and biometrics are simulations. No physical locks, cameras, relays, MQTT broker, Home Assistant instance, or sensors are connected.
- The Task Runner creates plans and code artifacts. It does not run arbitrary shell commands, deploy projects, or access external accounts.
- Code execution offered by Gemini is an isolated provider sandbox; it cannot access the user's device, local files, or shell.
- Local tools can only update browser-side demo state. They cannot perform real-world actions.
- Learned lessons, UI preferences, and personal API tokens remain browser-local. Durable cloud memory and token-vault synchronization are not implemented.
- Google Search grounding is disabled by default. URL context and search depend on the configured model/provider capabilities and environment flags.

## Environment variables

Configure secrets in Vercel Project Settings → Environment Variables. Never commit real credentials.

| Variable | Required | Purpose |
|---|---:|---|
| `GEMINI_API_KEY` | Yes for cloud AI | Google AI Studio API key |
| `GEMINI_MODEL` | No | Model name; defaults to `gemini-helium` |
| `GEMINI_ENABLE_SEARCH` | No | Set `true` only when search grounding is available to the account/model |
| `VITE_NEON_AUTH_URL` | Yes for sign-in | Public Neon Managed Auth URL used by the browser |
| `NEON_AUTH_BASE_URL` | Yes for API auth | Neon Auth issuer base URL used for JWT issuer validation |
| `NEON_AUTH_JWKS_URL` | Yes for API auth | Public JWKS URL used to verify signed sessions |
| `DATABASE_URL` | Yes for cloud chat persistence | Neon Postgres connection string (secret) |

Use `.env.example` as a placeholder template for local setup. Keep private values in your local ignored `.env` file or Vercel's encrypted environment-variable store.

## Local development

```bash
npm install
cp .env.example .env
npm run dev
```

The local Express server in `server.ts` serves the development app and local API routes.

## Quality checks

```bash
npm run lint
npm run build
```

GitHub Actions runs TypeScript checking and a production Vite build on pushes and pull requests targeting `main`.

## Database

SQL migrations are in `db/migrations/`:

- `001_bootstrap.sql` creates the migration ledger.
- `002_account_persistence.sql` creates account-scoped users, conversations, messages, learned lessons, and settings tables.

The currently connected Neon database reports both migrations applied and all six expected public tables present. Chat persistence has existing rows. Learned lessons and user settings are not yet wired to cloud persistence.

## Security and privacy

- Never commit API keys, passwords, access tokens, or database connection strings.
- AI routes require a valid authenticated bearer token.
- Chat API responses disable caching.
- Do not send passwords, API keys, customer records, or other sensitive information in prompts.
- Gemini free-tier quota and data-use terms are controlled by Google; review the provider's current terms before sending confidential information.
- Keep production access restricted until rate limiting, abuse controls, account lifecycle, and privacy/retention requirements are fully reviewed.

## Known remaining work

1. Run a real browser sign-up/sign-in/sign-out and session-refresh test.
2. Verify chat save, reload, and cross-session restore using a normal user account.
3. Test Gemini response under an available quota; a configured key does not guarantee remaining quota.
4. Add rate limiting and request-abuse protection to AI endpoints before wider public access.
5. Wire cloud persistence for learned lessons and settings, if desired.
6. Add automated API integration tests and accessibility/mobile-browser checks.
7. Decide whether real external tools or hardware integrations are wanted; none are currently connected.

A green deployment means the application built and deployed. It does not by itself prove that every integration above passed an end-to-end test.
