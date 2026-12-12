import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const customerToken = generateToken({ id: randomUUID(), role: "user" });

const nextYear = new Date().getFullYear() + 1;

/** id of the event every test updates: 100 seats, 30 already booked (70 available). */
let eventId: string;

async function getEvent(id: string) {
  const { rows } = await pool.query("SELECT * FROM events WHERE id = $1", [id]);
  return rows[0];
}

function update(id: string, body: object, token = adminToken) {
  return request(app).put(`/api/events/${id}`).set("Authorization", `Bearer ${token}`).send(body);
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const { rows } = await pool.query(
    `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
     VALUES ('ROCK-1', 'Rock Night', 'City Stadium', 'concert', $1, 1500, 100, 70)
     RETURNING id`,
    [`${nextYear}-03-15T19:30:00.000Z`]
  );
  eventId = rows[0].id;
});

afterAll(async () => {
  await pool.end();
});

describe("PUT /api/events/:id (admin updates an event)", () => {
  it("updates only the fields sent and leaves the rest unchanged", async () => {
    const res = await update(eventId, { name: "Rock Night Live", price: 1999.99 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: eventId,
      name: "Rock Night Live",
      price: "1999.99",
      event_code: "ROCK-1",
      venue: "City Stadium",
      category: "concert",
      total_seats: 100,
      seats_available: 70,
    });
    expect(await getEvent(eventId)).toMatchObject({ name: "Rock Night Live", price: "1999.99" });
  });

  it("updates every field at once", async () => {
    const res = await update(eventId, {
      eventCode: "JAZZ-1",
      name: "Jazz Evening",
      venue: "Blue Hall",
      category: "theatre",
      dateTime: `${nextYear}-05-01T18:00:00.000Z`,
      price: 800,
      totalSeats: 100,
    });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      event_code: "JAZZ-1",
      name: "Jazz Evening",
      venue: "Blue Hall",
      category: "theatre",
      price: "800.00",
    });
    expect(new Date(res.body.event.date_time).toISOString()).toBe(`${nextYear}-05-01T18:00:00.000Z`);
  });

  it("keeps booked seats booked when totalSeats changes", async () => {
    const res = await update(eventId, { totalSeats: 150 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ total_seats: 150, seats_available: 120 });
  });

  it("refuses to cut totalSeats below the seats already booked (400)", async () => {
    const res = await update(eventId, { totalSeats: 20 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already booked/i);
    expect(await getEvent(eventId)).toMatchObject({ total_seats: 100, seats_available: 70 });
  });

  it("rejects an event code used by another event (409)", async () => {
    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
       VALUES ('TAKEN', 'Other', 'Hall', 'sports', $1, 100, 10, 10)`,
      [`${nextYear}-06-01T10:00:00.000Z`]
    );

    const res = await update(eventId, { eventCode: "TAKEN" });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/event code already exists/i);
    expect((await getEvent(eventId)).event_code).toBe("ROCK-1");
  });

  it("allows sending the event's own code unchanged", async () => {
    const res = await update(eventId, { eventCode: "ROCK-1", name: "Renamed" });

    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe("Renamed");
  });

  it("returns 404 for an event that does not exist", async () => {
    const res = await update(randomUUID(), { name: "Ghost" });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Event not found");
  });

  it("returns 400 for an id that is not a valid event id", async () => {
    const res = await update("not-an-id", { name: "Bad" });

    expect(res.status).toBe(400);
  });
});

describe("PUT /api/events/:id: validation", () => {
  it.each([
    ["category is not allowed", { category: "opera" }, "category"],
    ["dateTime is in the past", { dateTime: "2020-01-01T10:00:00.000Z" }, "dateTime"],
    ["price is negative", { price: -1 }, "price"],
    ["totalSeats is zero", { totalSeats: 0 }, "totalSeats"],
    ["name is blank", { name: "  " }, "name"],
  ])("rejects the update with 400 when %s", async (_case, body, field) => {
    const res = await update(eventId, body);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors).toHaveProperty(field);
    expect(await getEvent(eventId)).toMatchObject({ name: "Rock Night", price: "1500.00" });
  });

  it("rejects an empty body (nothing to update)", async () => {
    const res = await update(eventId, {});

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
  });

  it("rejects fields that cannot be set directly, like seatsAvailable", async () => {
    const res = await update(eventId, { seatsAvailable: 1000 });

    expect(res.status).toBe(400);
    expect((await getEvent(eventId)).seats_available).toBe(70);
  });
});

describe("PUT /api/events/:id: authorization", () => {
  it("does not let a customer update an event (403)", async () => {
    const res = await update(eventId, { name: "Hacked" }, customerToken);

    expect(res.status).toBe(403);
    expect((await getEvent(eventId)).name).toBe("Rock Night");
  });

  it("does not let a request without a token update an event (401)", async () => {
    const res = await request(app).put(`/api/events/${eventId}`).send({ name: "Hacked" });

    expect(res.status).toBe(401);
    expect((await getEvent(eventId)).name).toBe("Rock Night");
  });
});
