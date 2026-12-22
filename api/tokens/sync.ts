export default function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Allow', 'GET');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' });
  return res.status(200).json({
    ok: true,
    activeTokens: 0,
    persistence: 'browser-local-only',
    message: 'AETHER personal API tokens are stored only in this browser and are never uploaded to the server.',
  });
}
