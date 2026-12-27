import { getAppPool } from './db.js';
import { getClientIp, opaqueBucket, type RateLimitPolicy } from './request-guards.js';

type BucketResult = { count: number; window_started_at: Date | string };

async function consumeBucket(key: string, windowMs: number): Promise<BucketResult> {
  const result = await getAppPool().query(
    `INSERT INTO public.aether_rate_limits (bucket_key, window_started_at, request_count, updated_at)
     VALUES ($1, now(), 1, now())
     ON CONFLICT (bucket_key) DO UPDATE SET
       request_count = CASE
         WHEN public.aether_rate_limits.window_started_at <= now() - ($2::bigint * interval '1 millisecond') THEN 1
         ELSE public.aether_rate_limits.request_count + 1
       END,
       window_started_at = CASE
         WHEN public.aether_rate_limits.window_started_at <= now() - ($2::bigint * interval '1 millisecond') THEN now()
         ELSE public.aether_rate_limits.window_started_at
       END,
       updated_at = now()
     RETURNING request_count, window_started_at`,
    [key, windowMs],
  );
  return { count: Number(result.rows[0].request_count), window_started_at: result.rows[0].window_started_at };
}

function retrySeconds(bucket: BucketResult, windowMs: number): number {
  const start = new Date(bucket.window_started_at).getTime();
  return Math.max(1, Math.ceil((start + windowMs - Date.now()) / 1000));
}

/**
 * Shared, atomic PostgreSQL-backed rate limiting for serverless instances.
 * Fails closed when the migration/database is unavailable; it never silently
 * falls back to per-process memory.
 */
export async function enforceRateLimit(
  req: any,
  res: any,
  route: string,
  userId: string | null,
  policy: RateLimitPolicy,
): Promise<boolean> {
  const ip = getClientIp(req);
  const checks: Array<{ key: string; windowMs: number; limit: number }> = [
    { key: route + ':ip:' + opaqueBucket(ip), windowMs: 60_000, limit: policy.ipPerMinute },
  ];
  if (userId && policy.userPerMinute) {
    checks.push({ key: route + ':user:' + opaqueBucket(userId), windowMs: 60_000, limit: policy.userPerMinute });
  }
  if (userId && policy.userPerDay) {
    checks.push({ key: route + ':day:' + opaqueBucket(userId), windowMs: 86_400_000, limit: policy.userPerDay });
  }

  try {
    for (const check of checks) {
      const bucket = await consumeBucket(check.key, check.windowMs);
      if (bucket.count > check.limit) {
        const retryAfter = retrySeconds(bucket, check.windowMs);
        res.setHeader('Retry-After', String(retryAfter));
        res.setHeader('Cache-Control', 'no-store');
        res.status(429).json({
          error: 'AETHER request limit reached. Please wait before trying again.',
          code: 'RATE_LIMITED',
          retryAfter,
        });
        return false;
      }
    }
    return true;
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({
      error: 'Request protection is temporarily unavailable. Please retry shortly.',
      code: 'RATE_LIMIT_UNAVAILABLE',
    });
    return false;
  }
}

export function enforceBodySize(req: any, res: any, maxBytes: number): boolean {
  const { exceedsRequestLimit } = requireRequestGuards();
  if (!exceedsRequestLimit(req, maxBytes)) return true;
  res.setHeader('Cache-Control', 'no-store');
  res.status(413).json({ error: 'Request body is too large.', code: 'REQUEST_TOO_LARGE' });
  return false;
}

function requireRequestGuards() {
  // Kept as a small function to make the public guard API easy to unit-test.
  return { exceedsRequestLimit: (req: any, maxBytes: number) => {
    const length = Number(req.headers?.['content-length']);
    if (Number.isFinite(length) && length >= 0) return length > maxBytes;
    if (typeof req.body === 'string') return Buffer.byteLength(req.body, 'utf8') > maxBytes;
    if (req.body && typeof req.body === 'object') {
      try { return Buffer.byteLength(JSON.stringify(req.body), 'utf8') > maxBytes; } catch { return true; }
    }
    return false;
  } };
}
