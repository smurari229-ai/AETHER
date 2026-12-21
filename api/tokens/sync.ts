export default function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  // Vercel Functions are stateless. Do not pretend this in-memory sync is durable or
  // authorize external requests with browser-supplied token records.
  return res.status(200).json({
    ok: true,
    activeTokens: 0,
    persistence: 'not-configured',
    message: 'Local token records remain in this browser. Server-side token authentication requires a persistent database and signed-token implementation.',
  });
}
