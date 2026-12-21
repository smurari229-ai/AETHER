# AETHER

AETHER is a browser-based AI assistant dashboard with Gemini chat, local demo controls, voice input/output where supported, a code drafting panel, and a task-planning panel.

## Current deployment architecture

- Frontend: React + Vite, deployed on Vercel.
- API: Vercel Node.js Functions under `/api/*`.
- AI provider: Google Gen AI SDK using the Gemini Interactions API.
- Default model: `gemini-helium` (override with `GEMINI_MODEL`).
- Required secret: `GEMINI_API_KEY` in Vercel Project Settings → Environment Variables.
- Optional `GEMINI_ENABLE_SEARCH=true` enables Google Search grounding. It stays disabled by default to preserve the zero-cost setup.

## Local development

```bash
npm install
npm run dev
```

The local Express server in `server.ts` serves the development app and local API routes.

## Verification

```bash
npm run lint
npm run build
```

GitHub Actions runs the same type-check and production build on pushes to `main` and pull requests.

## Honest capability boundaries

- Smart Home controls and environmental/biometric readings are browser-side simulations. No real locks, cameras, relays, MQTT broker, Home Assistant instance, or physical sensors are connected.
- The Task Runner generates plans and code drafts; it does not execute arbitrary shell commands, deploy projects, or access external accounts.
- Browser-local tokens are placeholders only. Durable token authentication and server-side persistence are not configured.
- Chat actions can change only the local simulated UI state, subject to the in-app permission matrix.
- The model can use Google's isolated Python code-execution tool when the Code Engine permission is enabled; this sandbox does not access the user's device, local files, or shell.
- Chat history and preferences are stored in browser localStorage. They are not shared cloud memory.
- URL context can inspect URLs included in a prompt; general Google Search grounding stays disabled by default.
- The deployment currently uses Vercel Authentication protection. Public access should remain disabled until rate limiting, user authentication, durable storage, and abuse protections are implemented.

## Cost and data notes

Gemini Helium has a free Standard tier with usage limits; paid rates apply after upgrading. Google states that Free-tier prompts and responses may be used to improve its products. Do not send passwords, API keys, customer records, or other sensitive information. Google Search grounding is disabled by default because it is not available on the Free tier.

## Security notes

Never commit API keys, access tokens, passwords, or private credentials. Configure secrets directly in Vercel. Do not paste secrets into issues, source files, or chat messages.
