import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const DAY = 24 * 60 * 60 * 1000;

async function insertUser(email: string): Promise<string> {
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ('Test', $1, 'hash') RETURNING id",
    [email]
  );
  return rows[0].id;
}

/** Inserts an event with 100 seats, of which `booked` are already taken. */
async function insertEvent(code: string, daysFromNow: number, booked: number): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ($1, $1, 'City Stadium', 'concert', $2, 500, 100, $3)
     RETURNING id`,
    [code, new Date(Date.now() + daysFromNow * DAY), 100 - booked]
  );
  return rows[0].id;
}

async function insertBooking(userId: string, eventId: string, tickets: number): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price)
     VALUES ($1, $2, $3, 500, 500 * $3::int) RETURNING id`,
    [userId, eventId, tickets]
  );
  return rows[0].id;
}

async function getBooking(id: string) {
  const { rows } = await pool.query("SELECT status, cancelled_at FROM bookings WHERE id = $1", [id]);
  return rows[0];
}

async function seatsAvailable(eventId: string): Promise<number> {
  const { rows } = await pool.query("SELECT seats_available FROM events WHERE id = $1", [eventId]);
  return rows[0].seats_available;
}

function cancel(bookingId: string, token: string) {
  return request(app).post(`/api/bookings/${bookingId}/cancel`).set("Authorization", `Bearer ${token}`);
}

let raviToken: string;
let otherToken: string;
let eventId: string;
let bookingId: string;

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const raviId = await insertUser("ravi@x.com");
  const otherId = await insertUser("other@x.com");
  raviToken = generateToken({ id: raviId, role: "user" });
  otherToken = generateToken({ id: otherId, role: "user" });
  eventId = await insertEvent("ROCK", 10, 2);
  bookingId = await insertBooking(raviId, eventId, 2); // Ravi booked 2 of the 100 seats
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/bookings/:id/cancel (owner cancels a booking)", () => {
  it("marks the booking cancelled with the cancelled date, and returns its seats", async () => {
    const res = await cancel(bookingId, raviToken);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ id: bookingId, status: "cancelled", tickets: 2 });
    expect(Math.abs(Date.now() - new Date(res.body.booking.cancelled_at).getTime())).toBeLessThan(60_000);
    expect((await getBooking(bookingId)).status).toBe("cancelled");
    expect(await seatsAvailable(eventId)).toBe(100);
  });

  it("keeps the booking row (cancelling is not deleting)", async () => {
    const res = await cancel(bookingId, raviToken);

    expect(res.status).toBe(200);
    const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM bookings");
    expect(rows[0].count).toBe(1);
    expect((await getBooking(bookingId)).status).toBe("cancelled");
  });

  it("refuses to cancel the same booking twice (409)", async () => {
    await cancel(bookingId, raviToken);

    const res = await cancel(bookingId, raviToken);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already cancelled/i);
    expect(await seatsAvailable(eventId)).toBe(100);
  });

  it("returns the seats only once when two cancel requests race", async () => {
    const results = await Promise.all([cancel(bookingId, raviToken), cancel(bookingId, raviToken)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await seatsAvailable(eventId)).toBe(100);
  });

  it("refuses to cancel once the event has started (400)", async () => {
    const raviId = (await pool.query("SELECT id FROM users WHERE email = 'ravi@x.com'")).rows[0].id;
    const pastEventId = await insertEvent("PAST", -1, 3);
    const pastBookingId = await insertBooking(raviId, pastEventId, 3);

    const res = await cancel(pastBookingId, raviToken);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already started/i);
    expect((await getBooking(pastBookingId)).status).toBe("confirmed");
    expect(await seatsAvailable(pastEventId)).toBe(97);
  });
});

describe("POST /api/bookings/:id/cancel: only the user who made it", () => {
  it("does not let another customer cancel someone else's booking (403)", async () => {
    const res = await cancel(bookingId, otherToken);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/only cancel your own/i);
    expect(await getBooking(bookingId)).toEqual({ status: "confirmed", cancelled_at: null });
    expect(await seatsAvailable(eventId)).toBe(98);
  });

  it("does not let an admin cancel a customer's booking (403)", async () => {
    const res = await cancel(bookingId, generateToken({ id: randomUUID(), role: "admin" }));

    expect(res.status).toBe(403);
    expect((await getBooking(bookingId)).status).toBe("confirmed");
  });

  it("rejects a valid token whose user no longer exists (401)", async () => {
    const res = await cancel(bookingId, generateToken({ id: randomUUID(), role: "user" }));

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Your account no longer exists");
    expect((await getBooking(bookingId)).status).toBe("confirmed");
  });

  it("rejects a request without a token (401)", async () => {
    const res = await request(app).post(`/api/bookings/${bookingId}/cancel`);

    expect(res.status).toBe(401);
    expect((await getBooking(bookingId)).status).toBe("confirmed");
  });
});

describe("POST /api/bookings/:id/cancel: validation", () => {
  it("returns 404 for a booking that does not exist", async () => {
    const res = await cancel(randomUUID(), raviToken);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Booking not found");
  });

  it.each(["not-an-id", "123", "' OR '1'='1"])("rejects the invalid booking id %p with 400", async (badId) => {
    const res = await cancel(encodeURIComponent(badId), raviToken);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid booking id");
    expect((await getBooking(bookingId)).status).toBe("confirmed");
  });
});
