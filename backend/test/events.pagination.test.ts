import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const DAY = 24 * 60 * 60 * 1000;

/** E01 is the soonest upcoming event, E15 the latest. */
const UPCOMING = Array.from({ length: 15 }, (_, i) => `E${String(i + 1).padStart(2, "0")}`);

const codes = (body: { events?: { event_code: string }[] }) => (body.events ?? []).map((e) => e.event_code);

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const insert = (code: string, days: number) =>
    pool.query(
      `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
       VALUES ($1, $2, 'City Hall', 'concert', $3, 500, 100, 100)`,
      [code, `Event ${code}`, new Date(Date.now() + days * DAY)]
    );
  await insert("PAST", -1);
  for (const [i, code] of UPCOMING.entries()) await insert(code, i + 1);
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/events: 10 events per page", () => {
  it("returns only the 10 soonest upcoming events, not all of them", async () => {
    const res = await request(app).get("/api/events");

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(0, 10));
    expect(res.body).toMatchObject({ page: 1, pageSize: 10, hasMore: true });
  });

  it("returns the next events on page 2, and says there are no more", async () => {
    const res = await request(app).get("/api/events").query({ page: "2" });

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(10));
    expect(res.body).toMatchObject({ page: 2, hasMore: false });
  });

  it("returns an empty list past the last page", async () => {
    const res = await request(app).get("/api/events").query({ page: "3" });

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual([]);
    expect(res.body.hasMore).toBe(false);
  });

  it.each(["0", "-1", "1.5", "abc"])("rejects page=%s (400)", async (page) => {
    const res = await request(app).get("/api/events").query({ page });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("page");
  });
});

describe("GET /api/events/search: 10 events per page", () => {
  it("returns only the first 10 matches, not all of them", async () => {
    const res = await request(app).get("/api/events/search").query({ category: "concert" });

    expect(res.status).toBe(200);
    // No date filter, so the past event is a match too (it is the earliest).
    expect(codes(res.body)).toEqual(["PAST", ...UPCOMING.slice(0, 9)]);
    expect(res.body).toMatchObject({ page: 1, pageSize: 10, hasMore: true });
  });

  it("returns only upcoming matches when the frontend sends dateFrom = now", async () => {
    const res = await request(app).get("/api/events/search").query({ dateFrom: new Date().toISOString() });

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(0, 10));
  });

  it("returns the remaining matches on page 2", async () => {
    const res = await request(app)
      .get("/api/events/search")
      .query({ dateFrom: new Date().toISOString(), page: "2" });

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(10));
    expect(res.body).toMatchObject({ page: 2, hasMore: false });
  });

  it("rejects an invalid page (400)", async () => {
    const res = await request(app).get("/api/events/search").query({ page: "0" });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("page");
  });
});
