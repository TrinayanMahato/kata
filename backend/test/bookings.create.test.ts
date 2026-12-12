import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const adminToken = generateToken({ id: randomUUID(), role: "admin" });

let customerId: string;
let customerToken: string;

const DAY = 24 * 60 * 60 * 1000;

/** Inserts an event and returns its id. */
async function insertEvent(code: string, opts: { daysFromNow?: number; price?: number; seats?: number } = {}) {
  const { daysFromNow = 10, price = 1500, seats = 100 } = opts;
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ($1, $1, 'City Stadium', 'concert', $2, $3, $4, $4)
     RETURNING id`,
    [code, new Date(Date.now() + daysFromNow * DAY), price, seats]
  );
  return rows[0].id as string;
}

async function seatsAvailable(eventId: string): Promise<number> {
  const { rows } = await pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  return rows[0].seats_available;
}

async function countBookings(): Promise<number> {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM bookings");
  return rows[0].count;
}

function book(eventId: string, body: object, token = customerToken) {
  return request(app).post(`/api/events/${eventId}/book`).set("Authorization", `Bearer ${token}`).send(body);
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const { rows } = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ('Ravi', 'ravi@x.com', 'hash') RETURNING id`
  );
  customerId = rows[0].id;
  customerToken = generateToken({ id: customerId, role: "user" });
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/events/:id/book (customer books tickets)", () => {
  it("books tickets, stores the booking and reduces the seats available", async () => {
    const eventId = await insertEvent("ROCK", { price: 1500, seats: 100 });

    const res = await book(eventId, { tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      user_id: customerId,
      event_id: eventId,
      tickets: 2,
      unit_price: "1500.00",
      total_price: "3000.00",
      status: "confirmed",
      cancelled_at: null,
    });
    expect(res.body.booking.id).toEqual(expect.any(String));
    expect(Math.abs(Date.now() - new Date(res.body.booking.booked_at).getTime())).toBeLessThan(60_000);
    expect(await seatsAvailable(eventId)).toBe(98);
    expect(await countBookings()).toBe(1);
  });

  it("can book exactly the last remaining seats", async () => {
    const eventId = await insertEvent("SMALL", { seats: 3 });

    const res = await book(eventId, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(await seatsAvailable(eventId)).toBe(0);
  });

  it("refuses more tickets than seats available (409) and changes nothing", async () => {
    const eventId = await insertEvent("SMALL", { seats: 3 });

    const res = await book(eventId, { tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/only 3 seats available/i);
    expect(await seatsAvailable(eventId)).toBe(3);
    expect(await countBookings()).toBe(0);
  });

  it("refuses to book a sold-out event (409)", async () => {
    const eventId = await insertEvent("SOLD", { seats: 1 });
    await book(eventId, { tickets: 1 });

    const res = await book(eventId, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(await seatsAvailable(eventId)).toBe(0);
    expect(await countBookings()).toBe(1);
  });

  it("refuses to book an event that has already started (400)", async () => {
    const eventId = await insertEvent("PAST", { daysFromNow: -1, seats: 10 });

    const res = await book(eventId, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already started/i);
    expect(await seatsAvailable(eventId)).toBe(10);
    expect(await countBookings()).toBe(0);
  });

  it("never overbooks when two customers race for the last seats", async () => {
    const eventId = await insertEvent("RACE", { seats: 3 });

    const results = await Promise.all([book(eventId, { tickets: 2 }), book(eventId, { tickets: 2 })]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await seatsAvailable(eventId)).toBe(1);
    expect(await countBookings()).toBe(1);
  });

  it("returns 404 for an event that does not exist", async () => {
    const res = await book(randomUUID(), { tickets: 1 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Event not found");
  });

  it("returns 400 for an id that is not a valid event id", async () => {
    const res = await book("not-an-id", { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid event id");
  });
});

describe("POST /api/events/:id/book: validation", () => {
  it.each([
    ["tickets is zero", { tickets: 0 }],
    ["tickets is negative", { tickets: -2 }],
    ["tickets is not a whole number", { tickets: 2.5 }],
    ["tickets is text", { tickets: "2" }],
    ["tickets is missing", {}],
  ])("rejects the booking with 400 when %s, and seats do not change", async (_case, body) => {
    const eventId = await insertEvent("ROCK", { seats: 100 });

    const res = await book(eventId, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors).toHaveProperty("tickets");
    expect(await seatsAvailable(eventId)).toBe(100);
    expect(await countBookings()).toBe(0);
  });

  it.each([
    ["unitPrice", { tickets: 2, unitPrice: 1 }],
    ["totalPrice", { tickets: 2, totalPrice: 1 }],
    ["status", { tickets: 2, status: "cancelled" }],
    ["eventId", { tickets: 2, eventId: randomUUID() }],
  ])("rejects a body that tries to set %s (only the backend sets it)", async (_field, body) => {
    const eventId = await insertEvent("ROCK", { seats: 100 });

    const res = await book(eventId, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(await seatsAvailable(eventId)).toBe(100);
    expect(await countBookings()).toBe(0);
  });
});

describe("POST /api/events/:id/book: authorization", () => {
  it("does not let an admin book tickets (403)", async () => {
    const eventId = await insertEvent("ROCK", { seats: 100 });

    const res = await book(eventId, { tickets: 1 }, adminToken);

    expect(res.status).toBe(403);
    expect(await seatsAvailable(eventId)).toBe(100);
  });

  it("does not let a request without a token book tickets (401)", async () => {
    const eventId = await insertEvent("ROCK", { seats: 100 });

    const res = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
    expect(await seatsAvailable(eventId)).toBe(100);
  });
});
