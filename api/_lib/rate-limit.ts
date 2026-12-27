import { getAppPool } from './db.js';
import { exceedsRequestLimit, getClientIp, opaqueBucket, type RateLimitPolicy } from './request-guards.js';

type BucketResult = { count: number; window_started_at: Date | string };
let lastPruneAttemptAt = 0;

async function pruneExpiredBuckets(): Promise<void> {
  if (Date.now() - lastPruneAttemptAt < 10 * 60 * 1000) return;
  lastPruneAttemptAt = Date.now();
  try {
    await getAppPool().query(
      `DELETE FROM public.aether_rate_limits
       WHERE bucket_key IN (
         SELECT bucket_key
         FROM public.aether_rate_limits
         WHERE updated_at < now() - interval '2 days'
         ORDER BY updated_at ASC
         LIMIT 500
       )`,
    );
  } catch {
    // Cleanup is best-effort; request enforcement below still fails closed.
  }
}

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
 * falls back to per-process memory. Expired opaque buckets are pruned in small
 * batches on a best-effort, per-instance schedule.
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
    await pruneExpiredBuckets();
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
  if (!exceedsRequestLimit(req, maxBytes)) return true;
  res.setHeader('Cache-Control', 'no-store');
  res.status(413).json({ error: 'Request body is too large.', code: 'REQUEST_TOO_LARGE' });
  return false;
}
