import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const customerToken = generateToken({ id: randomUUID(), role: "user" });

const DAY = 24 * 60 * 60 * 1000;

/** Inserts an event directly into the database, `daysFromNow` days away (negative = in the past). */
async function insertEvent(eventCode: string, daysFromNow: number): Promise<void> {
  await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ($1, $2, 'City Hall', 'concert', $3, 500, 100, 100)`,
    [eventCode, `Event ${eventCode}`, new Date(Date.now() + daysFromNow * DAY)]
  );
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/events (list upcoming events)", () => {
  beforeEach(async () => {
    await insertEvent("PAST", -2);
    await insertEvent("LATER", 30);
    await insertEvent("SOON", 1);
  });

  it("returns only upcoming events to an admin, soonest first", async () => {
    const res = await request(app).get("/api/events").set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { event_code: string }) => e.event_code)).toEqual(["SOON", "LATER"]);
  });

  it("returns the same upcoming events to a logged-in customer", async () => {
    const res = await request(app).get("/api/events").set("Authorization", `Bearer ${customerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { event_code: string }) => e.event_code)).toEqual(["SOON", "LATER"]);
  });

  it("returns every field the frontend needs for each event", async () => {
    const res = await request(app).get("/api/events").set("Authorization", `Bearer ${customerToken}`);

    expect(res.body.events[0]).toMatchObject({
      id: expect.any(String),
      event_code: "SOON",
      name: "Event SOON",
      venue: "City Hall",
      category: "concert",
      price: "500.00",
      total_seats: 100,
      seats_available: 100,
    });
    expect(res.body.events[0]).toHaveProperty("date_time");
  });

  it("is public: a guest without a token sees the upcoming events", async () => {
    const res = await request(app).get("/api/events");

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { event_code: string }) => e.event_code)).toEqual(["SOON", "LATER"]);
  });

  it("ignores an invalid token instead of rejecting the guest", async () => {
    const res = await request(app).get("/api/events").set("Authorization", "Bearer not-a-real-token");

    expect(res.status).toBe(200);
  });
});

describe("GET /api/events with no upcoming events", () => {
  it("returns an empty list, not an error", async () => {
    await insertEvent("OLD", -5);

    const res = await request(app).get("/api/events").set("Authorization", `Bearer ${customerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });
});
