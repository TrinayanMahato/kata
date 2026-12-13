import { Request, Response, NextFunction } from "express";
import { redis } from "../utils/redis";

/** Who a request comes from: the client IP (on Vercel, from X-Forwarded-For; see app.ts). */
export const clientIp = (req: Request): string | null => req.ip ?? null;

/** The email in the body, trimmed and lower-cased, or null if there isn't one. */
export const bodyEmail = (req: Request): string | null => {
  const email = req.body?.email;
  return typeof email === "string" && email.trim() ? email.trim().toLowerCase() : null;
};

interface RateLimitOptions {
  /** Part of the Redis key, e.g. "register": counters live at rl:<name>:<key>. */
  name: string;
  /** Requests allowed per window. */
  limit: number;
  windowSeconds: number;
  /** What to count by (IP, email...). Null skips the limit for that request. */
  key: (req: Request) => string | null;
  message?: string;
}

/**
 * Fixed-window rate limit with a Redis counter (INCR + EXPIRE).
 * The first request creates the counter with a TTL of windowSeconds
 * (EXPIRE ... NX, in the same MULTI, so a counter never lives forever);
 * when the count goes over the limit the request gets 429 with a
 * Retry-After header. If Redis fails, the request is let through and
 * the error logged (fail open), so a Redis outage doesn't take the
 * whole API down.
 */
export function rateLimit({
  name,
  limit,
  windowSeconds,
  key,
  message = "Too many requests. Please try again later.",
}: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const id = key(req);
    if (!id) {
      next();
      return;
    }

    const redisKey = `rl:${name}:${id}`;
    let count: number;
    let secondsLeft: number;
    try {
      const [incrReply, , ttlReply] = await redis
        .multi()
        .incr(redisKey)
        .expire(redisKey, windowSeconds, "NX")
        .ttl(redisKey)
        .exec();
      count = Number(incrReply);
      secondsLeft = Number(ttlReply);
    } catch (error) {
      console.error(`Rate limit ${name} skipped, Redis failed:`, error);
      next();
      return;
    }

    if (count > limit) {
      res.set("Retry-After", String(Math.max(secondsLeft, 1)));
      res.status(429).json({ message });
      return;
    }
    next();
  };
}
