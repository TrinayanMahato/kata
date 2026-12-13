import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";

/**
 * The customer site shows events in a 3-column grid, so the API returns
 * them 9 at a time (3 full rows). Tests run against event_booking_test.
 */

const DAY = 24 * 60 * 60 * 1000;

/** 12 upcoming events: E01 is the soonest, E12 the latest. */
const UPCOMING = Array.from({ length: 12 }, (_, i) => `E${String(i + 1).padStart(2, "0")}`);

const codes = (body: { events?: { event_code: string }[] }) => (body.events ?? []).map((e) => e.event_code);

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  for (const [i, code] of UPCOMING.entries()) {
    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
       VALUES ($1, $2, 'City Hall', 'concert', $3, 500, 100, 100)`,
      [code, `Event ${code}`, new Date(Date.now() + (i + 1) * DAY)]
    );
  }
});

afterAll(async () => {
  await pool.end();
});

describe("Events are returned 9 per page", () => {
  it("GET /api/events returns the 9 soonest events and says there are more", async () => {
    const res = await request(app).get("/api/events");

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(0, 9));
    expect(res.body).toMatchObject({ page: 1, pageSize: 9, hasMore: true });
  });

  it("GET /api/events?page=2 starts at the 10th event", async () => {
    const res = await request(app).get("/api/events").query({ page: "2" });

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(9));
    expect(res.body).toMatchObject({ page: 2, pageSize: 9, hasMore: false });
  });

  it("GET /api/events/search returns 9 matches per page", async () => {
    const res = await request(app).get("/api/events/search").query({ category: "concert" });

    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(UPCOMING.slice(0, 9));
    expect(res.body).toMatchObject({ page: 1, pageSize: 9, hasMore: true });
  });
});
