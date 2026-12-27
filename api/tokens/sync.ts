import { enforceBodySize, enforceRateLimit } from '../_lib/rate-limit.js';\n\nexport default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Allow', 'GET');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });\n  if (!enforceBodySize(req, res, 16 * 1024)) return;\n  if (!(await enforceRateLimit(req, res, 'tokens-sync', null, { ipPerMinute: 30 }))) return;
  return res.status(200).json({
    ok: true,
    activeTokens: 0,
    persistence: 'browser-local-only',
    message: 'AETHER personal API tokens are stored only in this browser and are never uploaded to the server.',
  });
}
