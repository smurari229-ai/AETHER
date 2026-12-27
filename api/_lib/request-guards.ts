import { createHash } from 'node:crypto';

export type RateLimitPolicy = {
  userPerMinute?: number;
  ipPerMinute: number;
  userPerDay?: number;
};

export function getClientIp(req: any): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  const candidate = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  if (candidate && candidate.length <= 64) return candidate;
  const realIp = req.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.length <= 64) return realIp.trim();
  return 'unknown';
}

export function getRequestSizeBytes(req: any): number {
  const contentLength = Number(req.headers?.['content-length']);
  if (Number.isFinite(contentLength) && contentLength >= 0) return contentLength;
  const body = req.body;
  if (typeof body === 'string') return Buffer.byteLength(body, 'utf8');
  if (body && typeof body === 'object') {
    try { return Buffer.byteLength(JSON.stringify(body), 'utf8'); } catch { return Number.POSITIVE_INFINITY; }
  }
  return 0;
}

export function exceedsRequestLimit(req: any, maxBytes: number): boolean {
  return getRequestSizeBytes(req) > maxBytes;
}

export function opaqueBucket(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
