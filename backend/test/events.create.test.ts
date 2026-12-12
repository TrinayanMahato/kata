import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const customerToken = generateToken({ id: randomUUID(), role: "user" });

const nextYear = new Date().getFullYear() + 1;

const validEvent = {
  eventCode: "ROCK-2027",
  name: "Rock Night",
  venue: "City Stadium",
  category: "concert",
  dateTime: `${nextYear}-03-15T19:30:00.000Z`,
  price: 1499.5,
  totalSeats: 200,
};

async function countEvents(): Promise<number> {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM events");
  return rows[0].count;
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/events (admin creates an event)", () => {
  it("lets an admin create an event, with all seats available", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      event_code: "ROCK-2027",
      name: "Rock Night",
      venue: "City Stadium",
      category: "concert",
      price: "1499.50",
      total_seats: 200,
      seats_available: 200,
    });
    expect(res.body.event.id).toEqual(expect.any(String));
    expect(new Date(res.body.event.date_time).toISOString()).toBe(validEvent.dateTime);
    expect(await countEvents()).toBe(1);
  });

  it("rejects a duplicate event code with 409", async () => {
    await request(app).post("/api/events").set("Authorization", `Bearer ${adminToken}`).send(validEvent);

    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, name: "Another Show" });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/event code already exists/i);
    expect(await countEvents()).toBe(1);
  });

  it.each([
    ["name is missing", { name: undefined }, "name"],
    ["name is blank", { name: "   " }, "name"],
    ["eventCode is missing", { eventCode: undefined }, "eventCode"],
    ["venue is missing", { venue: undefined }, "venue"],
    ["category is not allowed", { category: "opera" }, "category"],
    ["dateTime is not a date", { dateTime: "next friday" }, "dateTime"],
    ["dateTime is in the past", { dateTime: "2020-01-01T10:00:00.000Z" }, "dateTime"],
    ["price is negative", { price: -10 }, "price"],
    ["price is not a number", { price: "free" }, "price"],
    ["totalSeats is zero", { totalSeats: 0 }, "totalSeats"],
    ["totalSeats is not a whole number", { totalSeats: 2.5 }, "totalSeats"],
  ])("rejects invalid data with 400 when %s", async (_case, change, field) => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, ...change });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    expect(res.body.errors).toHaveProperty(field);
    expect(await countEvents()).toBe(0);
  });

  it("does not let a customer create an event (403)", async () => {
    const res = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${customerToken}`)
      .send(validEvent);

    expect(res.status).toBe(403);
    expect(await countEvents()).toBe(0);
  });

  it("does not let an unauthenticated request create an event (401)", async () => {
    const res = await request(app).post("/api/events").send(validEvent);

    expect(res.status).toBe(401);
    expect(await countEvents()).toBe(0);
  });
});
