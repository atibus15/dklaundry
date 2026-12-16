/**
 * In-memory fixed-window rate limiter. The app runs as a single Node process
 * on one VPS, so process memory is an adequate store; Nginx adds a second,
 * coarser limit in front of it.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  sweep(now);
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  const allowed = bucket.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSeconds: allowed ? 0 : Math.ceil((bucket.resetAt - now) / 1000),
  };
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/** Named limits used across the app. */
export const LIMITS = {
  booking: { limit: 5, windowMs: 10 * 60_000 },
  track: { limit: 20, windowMs: 10 * 60_000 },
  inquiry: { limit: 5, windowMs: 10 * 60_000 },
  login: { limit: 10, windowMs: 15 * 60_000 },
  export: { limit: 20, windowMs: 60_000 },
} as const;
