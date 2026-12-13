import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const customerToken = generateToken({ id: randomUUID(), role: "user" });

const DAY = 24 * 60 * 60 * 1000;

/** Inserts an event with `total` seats of which `available` are still free, and returns its id. */
async function insertEvent(total: number, available: number, daysFromNow = 10): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ($1, 'Rock Night', 'City Stadium', 'concert', $2, 1500, $3, $4)
     RETURNING id`,
    [`EV-${randomUUID().slice(0, 8)}`, new Date(Date.now() + daysFromNow * DAY), total, available]
  );
  return rows[0].id;
}

async function seats(eventId: string) {
  const { rows } = await pool.query("SELECT total_seats, seats_available FROM events WHERE id = $1", [eventId]);
  return rows[0];
}

function addSeats(eventId: string, body: object, token = adminToken) {
  return request(app).post(`/api/events/${eventId}/add-seats`).set("Authorization", `Bearer ${token}`).send(body);
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/events/:id/add-seats (admin adds seats)", () => {
  it("adds the seats to both total and available, keeping booked seats booked", async () => {
    const eventId = await insertEvent(100, 70); // 30 already booked

    const res = await addSeats(eventId, { seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ id: eventId, total_seats: 150, seats_available: 120 });
    expect(await seats(eventId)).toEqual({ total_seats: 150, seats_available: 120 });
  });

  it("re-opens a sold-out event", async () => {
    const eventId = await insertEvent(10, 0);

    const res = await addSeats(eventId, { seats: 5 });

    expect(res.status).toBe(200);
    expect(await seats(eventId)).toEqual({ total_seats: 15, seats_available: 5 });
  });

  it("refuses to add seats to an event that has already started (400)", async () => {
    const eventId = await insertEvent(10, 10, -1);

    const res = await addSeats(eventId, { seats: 5 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already started/i);
    expect(await seats(eventId)).toEqual({ total_seats: 10, seats_available: 10 });
  });

  it("returns 404 for an event that does not exist", async () => {
    const res = await addSeats(randomUUID(), { seats: 5 });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Event not found");
  });

  it("returns 400 for an id that is not a valid event id", async () => {
    const res = await addSeats("not-an-id", { seats: 5 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid event id");
  });
});

describe("POST /api/events/:id/add-seats: validation", () => {
  it.each([
    ["seats is zero", { seats: 0 }],
    ["seats is negative", { seats: -5 }],
    ["seats is not a whole number", { seats: 2.5 }],
    ["seats is text", { seats: "50" }],
    ["seats is missing", {}],
    ["seats is above 100000", { seats: 100001 }],
  ])("rejects the request with 400 when %s, and seats do not change", async (_case, body) => {
    const eventId = await insertEvent(100, 70);

    const res = await addSeats(eventId, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors).toHaveProperty("seats");
    expect(await seats(eventId)).toEqual({ total_seats: 100, seats_available: 70 });
  });

  it("rejects other fields such as seatsAvailable or totalSeats", async () => {
    const eventId = await insertEvent(100, 70);

    const res = await addSeats(eventId, { seats: 5, seatsAvailable: 1000 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(await seats(eventId)).toEqual({ total_seats: 100, seats_available: 70 });
  });
});

describe("POST /api/events/:id/add-seats: authorization", () => {
  it("does not let a customer add seats (403)", async () => {
    const eventId = await insertEvent(100, 70);

    const res = await addSeats(eventId, { seats: 5 }, customerToken);

    expect(res.status).toBe(403);
    expect(await seats(eventId)).toEqual({ total_seats: 100, seats_available: 70 });
  });

  it("does not let a request without a token add seats (401)", async () => {
    const eventId = await insertEvent(100, 70);

    const res = await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 5 });

    expect(res.status).toBe(401);
    expect(await seats(eventId)).toEqual({ total_seats: 100, seats_available: 70 });
  });
});
