import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { redis } from "../src/utils/redis";

/**
 * CORS: when deployed, the customer site and the admin portal are on other
 * domains than the API, so the API tells the browser which sites may call it.
 * The allowed sites come from CORS_ORIGINS (comma-separated).
 */

const CUSTOMER_SITE = "https://tickets.example.com";
const ADMIN_SITE = "https://admin.example.com";
const OTHER_SITE = "https://evil.example.com";

const savedOrigins = process.env.CORS_ORIGINS;

beforeAll(() => {
  process.env.CORS_ORIGINS = `${CUSTOMER_SITE}, ${ADMIN_SITE}`;
});

afterAll(async () => {
  process.env.CORS_ORIGINS = savedOrigins;
  await pool.end();
});

const preflight = (origin: string) =>
  request(app)
    .options("/api/events/1/book")
    .set("Origin", origin)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "content-type, authorization");

describe("CORS for the deployed sites", () => {
  it.each([CUSTOMER_SITE, ADMIN_SITE])("lets %s read API responses", async (origin) => {
    const res = await request(app).get("/api/events").set("Origin", origin);

    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.headers["vary"]).toMatch(/Origin/);
  });

  it("does not let any other site read API responses", async () => {
    const res = await request(app).get("/api/events").set("Origin", OTHER_SITE);

    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("adds no CORS headers to requests without an Origin (same site, curl, the Vite proxy)", async () => {
    const res = await request(app).get("/api/events");

    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("answers an allowed site's preflight with 204, the methods and the Authorization header", async () => {
    const res = await preflight(CUSTOMER_SITE);

    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(CUSTOMER_SITE);
    expect(res.headers["access-control-allow-methods"]).toEqual(expect.stringContaining("POST"));
    expect(res.headers["access-control-allow-methods"]).toEqual(expect.stringContaining("PUT"));
    expect(res.headers["access-control-allow-methods"]).toEqual(expect.stringContaining("DELETE"));
    expect(res.headers["access-control-allow-headers"]).toMatch(/authorization/i);
    expect(res.headers["access-control-allow-headers"]).toMatch(/content-type/i);
  });

  it("gives another site's preflight no CORS headers, so the browser blocks the request", async () => {
    const res = await preflight(OTHER_SITE);

    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("does not count preflights against the 100-per-minute API rate limit", async () => {
    await preflight(CUSTOMER_SITE);

    const counters: string[] = [];
    for await (const found of redis.scanIterator({ MATCH: "rl:api:*", COUNT: 100 })) {
      counters.push(...([] as string[]).concat(found as string | string[]));
    }
    expect(counters).toEqual([]);
  });
});
