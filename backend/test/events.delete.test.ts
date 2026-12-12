import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const customerToken = generateToken({ id: randomUUID(), role: "user" });

const nextYear = new Date().getFullYear() + 1;

/** id of the event the tests try to delete. */
let eventId: string;

async function eventExists(id: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT 1 FROM events WHERE id = $1", [id]);
  return rows.length === 1;
}

function remove(id: string, token = adminToken) {
  return request(app).delete(`/api/events/${id}`).set("Authorization", `Bearer ${token}`);
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ('ROCK-1', 'Rock Night', 'City Stadium', 'concert', $1, 1500, 100, 100)
     RETURNING id`,
    [`${nextYear}-03-15T19:30:00.000Z`]
  );
  eventId = rows[0].id;
});

afterAll(async () => {
  await pool.end();
});

describe("DELETE /api/events/:id (admin deletes an event)", () => {
  it("lets an admin delete an event and removes it from the database", async () => {
    const res = await remove(eventId);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Event deleted");
    expect(res.body.event).toMatchObject({ id: eventId, event_code: "ROCK-1" });
    expect(await eventExists(eventId)).toBe(false);
  });

  it("returns 404 when deleting the same event twice", async () => {
    await remove(eventId);

    const res = await remove(eventId);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Event not found");
  });

  it("returns 404 for an event that does not exist", async () => {
    const res = await remove(randomUUID());

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Event not found");
    expect(await eventExists(eventId)).toBe(true);
  });

  it("refuses to delete an event that has bookings (409)", async () => {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash) VALUES ('Ravi', 'ravi@x.com', 'hash') RETURNING id`
    );
    await pool.query(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price) VALUES ($1, $2, 2, 1500, 3000)`,
      [rows[0].id, eventId]
    );

    const res = await remove(eventId);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/has bookings/i);
    expect(await eventExists(eventId)).toBe(true);
  });
});

describe("DELETE /api/events/:id: validation", () => {
  it.each(["not-an-id", "123", "' OR '1'='1"])("rejects the invalid id %p with 400", async (badId) => {
    const res = await remove(encodeURIComponent(badId));

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid event id");
    expect(await eventExists(eventId)).toBe(true);
  });
});

describe("DELETE /api/events/:id: authorization", () => {
  it("does not let a customer delete an event (403)", async () => {
    const res = await remove(eventId, customerToken);

    expect(res.status).toBe(403);
    expect(await eventExists(eventId)).toBe(true);
  });

  it("does not let a request without a token delete an event (401)", async () => {
    const res = await request(app).delete(`/api/events/${eventId}`);

    expect(res.status).toBe(401);
    expect(await eventExists(eventId)).toBe(true);
  });

  it("does not accept a forged admin token (401)", async () => {
    const jwt = await import("jsonwebtoken");
    const forged = jwt.default.sign({ id: randomUUID(), role: "admin" }, "not-the-real-secret");

    const res = await remove(eventId, forged);

    expect(res.status).toBe(401);
    expect(await eventExists(eventId)).toBe(true);
  });
});
