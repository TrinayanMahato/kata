import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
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

async function insertEvent(code: string, name: string, daysFromNow: number): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ($1, $2, 'City Stadium', 'concert', $3, 500, 100, 100)
     RETURNING id`,
    [code, name, new Date(Date.now() + daysFromNow * DAY)]
  );
  return rows[0].id;
}

/** Inserts a booking made `hoursAgo` hours ago. */
async function insertBooking(
  userId: string,
  eventId: string,
  tickets: number,
  hoursAgo: number,
  status: "confirmed" | "cancelled" = "confirmed"
): Promise<string> {
  const bookedAt = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
  const { rows } = await pool.query(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status, booked_at, cancelled_at)
     VALUES ($1, $2, $3, 500, 500 * $3::int, $4, $5, $6)
     RETURNING id`,
    [userId, eventId, tickets, status, bookedAt, status === "cancelled" ? new Date() : null]
  );
  return rows[0].id;
}

function myBookings(token: string) {
  return request(app).get("/api/bookings/me").set("Authorization", `Bearer ${token}`);
}

let raviId: string;
let raviToken: string;
let otherId: string;
let rockId: string;
let techId: string;

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  raviId = await insertUser("ravi@x.com");
  otherId = await insertUser("other@x.com");
  raviToken = generateToken({ id: raviId, role: "user" });
  rockId = await insertEvent("ROCK", "Rock Night", 10);
  techId = await insertEvent("TECH", "Tech Summit", 20);
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/bookings/me (logged-in customer's bookings)", () => {
  it("returns only the logged-in user's bookings, newest first", async () => {
    const olderId = await insertBooking(raviId, rockId, 2, 5);
    const newerId = await insertBooking(raviId, techId, 1, 1);
    await insertBooking(otherId, rockId, 4, 2); // someone else's booking

    const res = await myBookings(raviToken);

    expect(res.status).toBe(200);
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([newerId, olderId]);
    expect(res.body.bookings.every((b: { user_id: string }) => b.user_id === raviId)).toBe(true);
  });

  it("returns every booking field plus the event details the page needs", async () => {
    const bookingId = await insertBooking(raviId, rockId, 2, 1);

    const res = await myBookings(raviToken);

    expect(res.body.bookings[0]).toMatchObject({
      id: bookingId,
      user_id: raviId,
      event_id: rockId,
      tickets: 2,
      unit_price: "500.00",
      total_price: "1000.00",
      status: "confirmed",
      cancelled_at: null,
      event: {
        id: rockId,
        event_code: "ROCK",
        name: "Rock Night",
        venue: "City Stadium",
        category: "concert",
      },
    });
    expect(res.body.bookings[0]).toHaveProperty("booked_at");
    expect(res.body.bookings[0].event).toHaveProperty("date_time");
  });

  it("includes cancelled bookings with their status", async () => {
    await insertBooking(raviId, rockId, 2, 3, "cancelled");

    const res = await myBookings(raviToken);

    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].status).toBe("cancelled");
    expect(res.body.bookings[0].cancelled_at).not.toBeNull();
  });

  it("returns an empty list for a user with no bookings", async () => {
    await insertBooking(otherId, rockId, 1, 1);

    const res = await myBookings(raviToken);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });
});

describe("GET /api/bookings/me: validating the user", () => {
  it("rejects a valid token whose user no longer exists (401)", async () => {
    const ghostToken = generateToken({ id: randomUUID(), role: "user" });

    const res = await myBookings(ghostToken);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Your account no longer exists");
  });

  it("rejects a request without a token (401)", async () => {
    const res = await request(app).get("/api/bookings/me");

    expect(res.status).toBe(401);
  });

  it("rejects a forged token (401)", async () => {
    const forged = jwt.sign({ id: raviId, role: "user" }, "not-the-real-secret");

    const res = await myBookings(forged);

    expect(res.status).toBe(401);
  });

  it("does not let an admin use the customer bookings page (403)", async () => {
    const res = await myBookings(generateToken({ id: randomUUID(), role: "admin" }));

    expect(res.status).toBe(403);
  });
});
