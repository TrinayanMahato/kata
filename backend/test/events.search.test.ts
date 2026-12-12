import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const customerToken = generateToken({ id: randomUUID(), role: "user" });
const adminToken = generateToken({ id: randomUUID(), role: "admin" });

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

/** Four events with different names, venues, categories, dates and prices. */
const EVENTS = [
  { code: "ROCK", name: "Rock Night", venue: "City Stadium", category: "concert", days: 10, price: 1500 },
  { code: "TECH", name: "Tech Summit", venue: "Convention Centre", category: "conference", days: 20, price: 5000 },
  { code: "CRICKET", name: "Cricket Final", venue: "City Stadium", category: "sports", days: 40, price: 800 },
  { code: "HAMLET", name: "Hamlet", venue: "Royal Theatre", category: "theatre", days: 60, price: 1200 },
];

/** Calls the search endpoint as a customer and returns the event codes found, in order. */
async function search(query: Record<string, string>) {
  const res = await request(app)
    .get("/api/events/search")
    .query(query)
    .set("Authorization", `Bearer ${customerToken}`);
  return { res, codes: (res.body.events ?? []).map((e: { event_code: string }) => e.event_code) };
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  for (const e of EVENTS) {
    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, 100, 100)`,
      [e.code, e.name, e.venue, e.category, daysFromNow(e.days), e.price]
    );
  }
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/events/search: filters", () => {
  it("finds events by part of the name, ignoring case", async () => {
    const { res, codes } = await search({ name: "rock" });
    expect(res.status).toBe(200);
    expect(codes).toEqual(["ROCK"]);
  });

  it("finds events by part of the venue, ignoring case", async () => {
    const { codes } = await search({ venue: "city stadium" });
    expect(codes).toEqual(["ROCK", "CRICKET"]);
  });

  it("finds events by category", async () => {
    const { codes } = await search({ category: "sports" });
    expect(codes).toEqual(["CRICKET"]);
  });

  it("finds events inside a date range", async () => {
    const { codes } = await search({
      dateFrom: daysFromNow(15).toISOString(),
      dateTo: daysFromNow(45).toISOString(),
    });
    expect(codes).toEqual(["TECH", "CRICKET"]);
  });

  it("includes the whole last day when dateTo is a plain date", async () => {
    const lastDay = daysFromNow(40).toISOString().slice(0, 10); // the CRICKET event's day, YYYY-MM-DD
    const { codes } = await search({ dateFrom: daysFromNow(15).toISOString(), dateTo: lastDay });
    expect(codes).toEqual(["TECH", "CRICKET"]);
  });

  it("finds events inside a price range (inclusive)", async () => {
    const { codes } = await search({ minPrice: "1200", maxPrice: "1500" });
    expect(codes).toEqual(["ROCK", "HAMLET"]);
  });

  it("combines several filters (all must match)", async () => {
    const { codes } = await search({ venue: "stadium", maxPrice: "1000" });
    expect(codes).toEqual(["CRICKET"]);
  });

  it("returns every event, soonest first, when no filter is given", async () => {
    const { codes } = await search({});
    expect(codes).toEqual(["ROCK", "TECH", "CRICKET", "HAMLET"]);
  });

  it("returns an empty list when nothing matches", async () => {
    const { res, codes } = await search({ name: "jazz" });
    expect(res.status).toBe(200);
    expect(codes).toEqual([]);
  });

  it("treats % and _ in the search text as plain characters, not wildcards", async () => {
    for (const name of ["%", "_"]) {
      const { res, codes } = await search({ name });
      expect(res.status).toBe(200);
      expect(codes).toEqual([]);
    }
  });

  it("is safe against SQL injection in the search text", async () => {
    const { res, codes } = await search({ name: "' OR '1'='1" });
    expect(res.status).toBe(200);
    expect(codes).toEqual([]);
    const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM events");
    expect(rows[0].count).toBe(4);
  });
});

describe("GET /api/events/search: validation", () => {
  it.each([
    ["category is not allowed", { category: "opera" }, "category"],
    ["minPrice is not a number", { minPrice: "cheap" }, "minPrice"],
    ["maxPrice is negative", { maxPrice: "-5" }, "maxPrice"],
    ["dateFrom is not a date", { dateFrom: "next friday" }, "dateFrom"],
    ["minPrice is above maxPrice", { minPrice: "2000", maxPrice: "1000" }, "minPrice"],
    ["dateFrom is after dateTo", { dateFrom: "2030-06-10", dateTo: "2030-06-01" }, "dateFrom"],
  ])("rejects the search with 400 when %s", async (_case, query, field) => {
    const { res } = await search(query);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors).toHaveProperty(field);
  });
});

describe("GET /api/events/search: access", () => {
  it("lets an admin search too", async () => {
    const res = await request(app)
      .get("/api/events/search")
      .query({ category: "theatre" })
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { event_code: string }) => e.event_code)).toEqual(["HAMLET"]);
  });

  it("is public: a guest without a token can search", async () => {
    const res = await request(app).get("/api/events/search").query({ name: "rock" });
    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { event_code: string }) => e.event_code)).toEqual(["ROCK"]);
  });

  it("still validates a guest's filters (400)", async () => {
    const res = await request(app).get("/api/events/search").query({ minPrice: "-5" });
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("minPrice");
  });
});
