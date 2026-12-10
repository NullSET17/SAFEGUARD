/**
 * Sliding-window in-memory IP rate limiter.
 * Automatically prunes expired timestamps and stale IP entries to prevent memory leaks.
 */

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

const requestLog = new Map<string, number[]>();

export function checkRateLimit(
  ip: string,
  limit = 15,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Prune stale entries across all IPs when map grows
  if (requestLog.size > 1000) {
    for (const [key, timestamps] of requestLog.entries()) {
      const valid = timestamps.filter((ts) => ts > windowStart);
      if (valid.length === 0) {
        requestLog.delete(key);
      } else {
        requestLog.set(key, valid);
      }
    }
  }

  const existing = requestLog.get(ip) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= limit) {
    const oldestActive = active[0] ?? now;
    requestLog.set(ip, active);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldestActive + windowMs,
    };
  }

  active.push(now);
  requestLog.set(ip, active);

  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    resetAt: now + windowMs,
  };
}
