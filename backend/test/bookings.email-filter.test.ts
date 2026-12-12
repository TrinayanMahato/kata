import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const HOUR = 60 * 60 * 1000;

const adminToken = generateToken({ id: randomUUID(), role: "admin" });

async function insertUser(name: string, email: string): Promise<string> {
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, 'hash') RETURNING id",
    [name, email]
  );
  return rows[0].id;
}

/** Inserts a booking made `hoursAgo` hours ago and returns its id. */
async function insertBooking(userId: string, eventId: string, hoursAgo: number): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status, booked_at)
     VALUES ($1, $2, 1, 500, 500, 'confirmed', $3)
     RETURNING id`,
    [userId, eventId, new Date(Date.now() - hoursAgo * HOUR)]
  );
  return rows[0].id;
}

function bookings(query: Record<string, string>) {
  return request(app).get("/api/bookings").query(query).set("Authorization", `Bearer ${adminToken}`);
}

const ids = (body: { bookings?: { id: string }[] }) => (body.bookings ?? []).map((b) => b.id);

/** Each customer's booking ids, newest first. */
let raviBookings: string[];
let priyaBookings: string[];

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const raviId = await insertUser("Ravi", "ravi@x.com");
  const priyaId = await insertUser("Priya", "Priya.Sharma@x.com");
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ('ROCK', 'Rock Night', 'City Stadium', 'concert', NOW() + INTERVAL '10 days', 500, 100, 100)
     RETURNING id`
  );
  const eventId = rows[0].id;

  // Ravi books 12 times, Priya 3 times, interleaved in time.
  raviBookings = [];
  priyaBookings = [];
  for (let i = 0; i < 15; i++) {
    if (i % 5 === 2) priyaBookings.push(await insertBooking(priyaId, eventId, i + 1));
    else raviBookings.push(await insertBooking(raviId, eventId, i + 1));
  }
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/bookings?email= (admin: filter bookings by customer email)", () => {
  it("returns only the bookings of the customer with that email, newest first", async () => {
    const res = await bookings({ email: "Priya.Sharma@x.com" });

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(priyaBookings);
    expect(res.body.bookings.every((b: { user: { email: string } }) => b.user.email === "Priya.Sharma@x.com")).toBe(true);
    expect(res.body.hasMore).toBe(false);
  });

  it("ignores upper and lower case", async () => {
    const res = await bookings({ email: "PRIYA.sharma@X.COM" });

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(priyaBookings);
  });

  it("matches part of an email", async () => {
    const res = await bookings({ email: "priya" });

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(priyaBookings);
  });

  it("pages the filtered bookings 10 at a time (Load more)", async () => {
    const first = await bookings({ email: "ravi@x.com" });
    const second = await bookings({ email: "ravi@x.com", page: "2" });

    expect(ids(first.body)).toEqual(raviBookings.slice(0, 10));
    expect(first.body.hasMore).toBe(true);
    expect(ids(second.body)).toEqual(raviBookings.slice(10));
    expect(second.body.hasMore).toBe(false);
  });

  it("returns an empty list when no customer's email matches", async () => {
    const res = await bookings({ email: "nobody@x.com" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ bookings: [], hasMore: false });
  });

  it("treats an empty email as no filter", async () => {
    const res = await bookings({ email: "" });

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(10);
    expect(res.body.hasMore).toBe(true);
  });

  it.each(["%", "_", "%@x.com"])("treats LIKE wildcards in %p as plain characters", async (email) => {
    const res = await bookings({ email });

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });

  it("sends the email to the database as a parameter, so SQL in it is not run", async () => {
    const res = await bookings({ email: "' OR '1'='1" });

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);

    const injected = await bookings({ email: "x'; DELETE FROM bookings; --" });
    expect(injected.status).toBe(200);
    const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM bookings");
    expect(rows[0].n).toBe(15);
  });

  it("rejects an email longer than 254 characters (400)", async () => {
    const res = await bookings({ email: `${"a".repeat(250)}@x.com` });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("email");
  });
});
