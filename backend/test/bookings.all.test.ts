import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const customerToken = generateToken({ id: randomUUID(), role: "user" });

async function insertUser(name: string, email: string): Promise<string> {
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, 'hash') RETURNING id",
    [name, email]
  );
  return rows[0].id;
}

async function insertEvent(code: string, name: string): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ($1, $2, 'City Stadium', 'concert', $3, 500, 100, 100)
     RETURNING id`,
    [code, name, new Date(Date.now() + 10 * DAY)]
  );
  return rows[0].id;
}

/** Inserts a booking made `hoursAgo` hours ago and returns its id. */
async function insertBooking(
  userId: string,
  eventId: string,
  hoursAgo: number,
  status: "confirmed" | "cancelled" = "confirmed"
): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status, booked_at, cancelled_at)
     VALUES ($1, $2, 2, 500, 1000, $3, $4, $5)
     RETURNING id`,
    [userId, eventId, status, new Date(Date.now() - hoursAgo * HOUR), status === "cancelled" ? new Date() : null]
  );
  return rows[0].id;
}

function allBookings(token: string | null, query: Record<string, string> = {}) {
  const req = request(app).get("/api/bookings").query(query);
  return token ? req.set("Authorization", `Bearer ${token}`) : req;
}

const ids = (body: { bookings?: { id: string }[] }) => (body.bookings ?? []).map((b) => b.id);

/** Booking ids, newest first (index 0 was booked most recently). */
let newestFirst: string[];
let raviId: string;
let rockId: string;

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  raviId = await insertUser("Ravi", "ravi@x.com");
  const priyaId = await insertUser("Priya", "priya@x.com");
  rockId = await insertEvent("ROCK", "Rock Night");
  const techId = await insertEvent("TECH", "Tech Summit");

  // 12 bookings by two customers on two events, one booked every hour; the 2nd newest is cancelled.
  newestFirst = [];
  for (let i = 0; i < 12; i++) {
    const user = i % 2 === 0 ? raviId : priyaId;
    const event = i % 3 === 0 ? rockId : techId;
    newestFirst.push(await insertBooking(user, event, i + 1, i === 1 ? "cancelled" : "confirmed"));
  }
});

afterAll(async () => {
  await pool.end();
});

describe("GET /api/bookings (admin: every customer's bookings)", () => {
  it("returns only the 10 newest bookings of all customers, not all of them", async () => {
    const res = await allBookings(adminToken);

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(newestFirst.slice(0, 10));
    expect(res.body).toMatchObject({ page: 1, pageSize: 10, hasMore: true });
  });

  it("returns the remaining bookings on page 2 (for Load more)", async () => {
    const res = await allBookings(adminToken, { page: "2" });

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual(newestFirst.slice(10));
    expect(res.body).toMatchObject({ page: 2, hasMore: false });
  });

  it("returns an empty list past the last page", async () => {
    const res = await allBookings(adminToken, { page: "3" });

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([]);
    expect(res.body.hasMore).toBe(false);
  });

  it("includes who booked, which event, and cancelled bookings with their status", async () => {
    const res = await allBookings(adminToken);

    expect(res.body.bookings[0]).toMatchObject({
      id: newestFirst[0],
      tickets: 2,
      unit_price: "500.00",
      total_price: "1000.00",
      status: "confirmed",
      cancelled_at: null,
      user: { id: raviId, name: "Ravi", email: "ravi@x.com" },
      event: { id: rockId, event_code: "ROCK", name: "Rock Night", venue: "City Stadium", category: "concert" },
    });
    expect(res.body.bookings[0]).toHaveProperty("booked_at");
    expect(res.body.bookings[0].event).toHaveProperty("date_time");
    expect(res.body.bookings[1]).toMatchObject({ id: newestFirst[1], status: "cancelled" });
    expect(res.body.bookings[1].cancelled_at).not.toBeNull();
  });

  it("never sends the customers' password hashes", async () => {
    const res = await allBookings(adminToken);

    expect(res.status).toBe(200);
    expect(res.body.bookings[0].user).toEqual({ id: raviId, name: "Ravi", email: "ravi@x.com" });
    expect(JSON.stringify(res.body)).not.toContain("hash");
  });

  it.each(["0", "-1", "1.5", "abc"])("rejects page=%s (400)", async (page) => {
    const res = await allBookings(adminToken, { page });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("page");
  });

  it("refuses a customer (403)", async () => {
    const res = await allBookings(customerToken);

    expect(res.status).toBe(403);
  });

  it("refuses a request without a token (401)", async () => {
    const res = await allBookings(null);

    expect(res.status).toBe(401);
  });
});

describe("GET /api/bookings with no bookings", () => {
  it("returns an empty list, not an error", async () => {
    await pool.query("TRUNCATE bookings");
    const res = await allBookings(adminToken);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ bookings: [], page: 1, hasMore: false });
  });
});
