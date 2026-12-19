import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types";

interface BucketRecord {
  timestamps: number[];
}

const buckets = new Map<string, BucketRecord>();
const MAX_TRACKED_KEYS = 2000;

export interface RateLimitOptions {
  keyPrefix: string;
  maxRequests: number;
  windowMs: number;
  methods?: string[];
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}

function getClientKey(c: Parameters<MiddlewareHandler<AppEnv>>[0]): string {
  const cfIp = c.req.header("CF-Connecting-IP")?.trim();
  if (cfIp) return cfIp;
  const xff = c.req.header("X-Forwarded-For")?.split(",")[0]?.trim();
  if (xff) return xff;
  return "local-client";
}

function pruneOldEntries(now: number, windowMs: number): void {
  if (buckets.size <= MAX_TRACKED_KEYS) return;
  for (const [k, record] of buckets) {
    const active = record.timestamps.filter((t) => now - t < windowMs);
    if (active.length === 0) {
      buckets.delete(k);
    } else {
      record.timestamps = active;
    }
    if (buckets.size <= MAX_TRACKED_KEYS / 2) break;
  }
}

export function rateLimit(options: RateLimitOptions): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (
      options.methods &&
      !options.methods.includes(c.req.method.toUpperCase())
    ) {
      await next();
      return;
    }
    const now = Date.now();
    pruneOldEntries(now, options.windowMs);

    const key = `${options.keyPrefix}:${getClientKey(c)}`;
    const existing = buckets.get(key);
    const activeTimestamps = (existing?.timestamps ?? []).filter(
      (t) => now - t < options.windowMs,
    );

    if (activeTimestamps.length >= options.maxRequests) {
      const oldest = activeTimestamps[0] ?? now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((options.windowMs - (now - oldest)) / 1000),
      );
      c.header("Retry-After", String(retryAfterSec));
      c.header("X-RateLimit-Limit", String(options.maxRequests));
      c.header("X-RateLimit-Remaining", "0");
      return c.json(
        {
          ok: false,
          error: `Too many requests. Please wait ${retryAfterSec} seconds and try again.`,
        },
        429,
      );
    }

    activeTimestamps.push(now);
    buckets.set(key, { timestamps: activeTimestamps });
    c.header("X-RateLimit-Limit", String(options.maxRequests));
    c.header(
      "X-RateLimit-Remaining",
      String(Math.max(0, options.maxRequests - activeTimestamps.length)),
    );

    await next();
  };
}
