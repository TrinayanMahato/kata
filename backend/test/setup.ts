import { redis } from "../src/utils/redis";

/**
 * Runs around every test file (jest.config.js setupFilesAfterEnv).
 * Rate limiting keeps its counters in Redis under "rl:", so tests use the
 * local Redis and start every test with no counters.
 */
beforeAll(async () => {
  if (!redis.isOpen) await redis.connect();
});

beforeEach(async () => {
  for await (const found of redis.scanIterator({ MATCH: "rl:*", COUNT: 100 })) {
    const keys = ([] as string[]).concat(found as string | string[]);
    if (keys.length) await redis.del(keys);
  }
});

afterAll(async () => {
  if (redis.isOpen) await redis.quit();
});
