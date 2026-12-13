import { redis } from "./redis";

/**
 * Failed-login counters for login and admin login, kept in Redis.
 * Within 15 minutes an email may fail 5 times and an IP 20 times (the IP
 * limit is higher so a shared office or college network isn't locked out
 * by a few typos). Only failures count; a successful login clears that
 * email's counter. If Redis fails, logins are not blocked (fail open).
 */
const WINDOW_SECONDS = 15 * 60;
const MAX_FAILS_PER_EMAIL = 5;
const MAX_FAILS_PER_IP = 20;

/** Customer and admin logins have separate counters. */
export type LoginScope = "login" | "admin-login";

const ipKey = (scope: LoginScope, ip: string) => `rl:${scope}-ip:${ip}`;
const emailKey = (scope: LoginScope, email: string) => `rl:${scope}-email:${email}`;

/** Seconds to wait before this IP or email may try again, or 0 if it isn't blocked. */
export async function loginBlockedFor(scope: LoginScope, ip: string, email: string): Promise<number> {
  try {
    const keys = [ipKey(scope, ip), emailKey(scope, email)];
    const [ipFails, emailFails] = await redis.mGet(keys);
    const blocked = [
      ...(Number(ipFails) >= MAX_FAILS_PER_IP ? [keys[0]] : []),
      ...(Number(emailFails) >= MAX_FAILS_PER_EMAIL ? [keys[1]] : []),
    ];
    if (blocked.length === 0) return 0;
    const secondsLeft = await Promise.all(blocked.map((key) => redis.ttl(key)));
    return Math.max(1, ...secondsLeft);
  } catch (error) {
    console.error("Login limit check skipped, Redis failed:", error);
    return 0;
  }
}

/** Counts one failed login for this IP and this email. */
export async function recordFailedLogin(scope: LoginScope, ip: string, email: string): Promise<void> {
  const keys = [ipKey(scope, ip), emailKey(scope, email)];
  try {
    await redis
      .multi()
      .incr(keys[0])
      .expire(keys[0], WINDOW_SECONDS, "NX")
      .incr(keys[1])
      .expire(keys[1], WINDOW_SECONDS, "NX")
      .exec();
  } catch (error) {
    console.error("Could not count a failed login, Redis failed:", error);
  }
}

/** After a successful login, forgets that email's failed attempts. */
export async function clearFailedLogins(scope: LoginScope, email: string): Promise<void> {
  try {
    await redis.del(emailKey(scope, email));
  } catch (error) {
    console.error("Could not clear failed logins, Redis failed:", error);
  }
}
