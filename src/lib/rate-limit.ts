type Bucket = { capacity: number; refillPerSec: number; tokens: number; lastRefill: number };
const buckets = new Map<string, Bucket>();
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets) {
    if (bucket.tokens >= bucket.capacity) buckets.delete(key);
  }
}

export type RateLimitConfig = { capacity: number; refillPerSec: number };

export const RATE_LIMITS = {
  auth: { capacity: 5, refillPerSec: 5 / 60 },
  checkout: { capacity: 10, refillPerSec: 10 / 60 },
  coverArt: { capacity: 3, refillPerSec: 3 / 60 },
  claim: { capacity: 10, refillPerSec: 10 / 60 },
  purchase: { capacity: 20, refillPerSec: 20 / 60 },
  subscribe: { capacity: 5, refillPerSec: 5 / 60 },
  wallet: { capacity: 5, refillPerSec: 5 / 60 },
  chat: { capacity: 30, refillPerSec: 30 / 60 },
  read: { capacity: 100, refillPerSec: 100 / 60 },
  write: { capacity: 30, refillPerSec: 30 / 60 },
} as const satisfies Record<string, RateLimitConfig>;

export type RateLimitKey = keyof typeof RATE_LIMITS;
export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: number };

function consume(key: string, config: RateLimitConfig): RateLimitResult {
  cleanup();
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { capacity: config.capacity, refillPerSec: config.refillPerSec, tokens: config.capacity, lastRefill: now };
    buckets.set(key, bucket);
  }
  const elapsedSec = (now - bucket.lastRefill) / 1000;
  bucket.tokens = Math.min(bucket.capacity, bucket.tokens + elapsedSec * bucket.refillPerSec);
  bucket.lastRefill = now;
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return { allowed: true, remaining: Math.floor(bucket.tokens), resetAt: now };
  }
  const secsToNext = (1 - bucket.tokens) / bucket.refillPerSec;
  return { allowed: false, remaining: 0, resetAt: now + Math.ceil(secsToNext * 1000) };
}

function getClientId(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "anonymous";
}

export function checkRateLimit(req: Request, route: RateLimitKey): RateLimitResult {
  return consume(`${getClientId(req)}:${route}`, RATE_LIMITS[route]);
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return { "X-RateLimit-Remaining": String(result.remaining), "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)) };
}

export function rateLimitResponse(result: RateLimitResult): Response {
  const retryAfterSec = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return new Response(JSON.stringify({ error: "rate limit exceeded", retryAfter: retryAfterSec }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": String(retryAfterSec), ...rateLimitHeaders(result) },
  });
}
