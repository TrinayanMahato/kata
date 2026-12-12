import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { createSchema } from "../src/models/schema";
import { pool } from "../src/utils/db";
import { generateToken } from "../src/utils/jwt";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

let userId: string;
let customerToken: string;

/** A valid message from the logged-in customer. */
const validBody = () => ({
  user_id: userId,
  name: "Ravi Kumar",
  email: "ravi@x.com",
  message: "Can I change the date of my booking for Rock Night?",
});

function send(body: object, token: string | null = customerToken) {
  const req = request(app).post("/api/contact").send(body);
  return token ? req.set("Authorization", `Bearer ${token}`) : req;
}

async function savedMessages() {
  const { rows } = await pool.query("SELECT * FROM contact_messages");
  return rows;
}

beforeAll(async () => {
  await createSchema(pool);
});

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ('Ravi', 'ravi@x.com', 'hash') RETURNING id"
  );
  userId = rows[0].id;
  customerToken = generateToken({ id: userId, role: "user" });
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/contact (customer sends a message)", () => {
  it("saves the message with the user, name, email and message (201)", async () => {
    const res = await send(validBody());

    expect(res.status).toBe(201);
    expect(res.body.contact).toMatchObject({
      user_id: userId,
      name: "Ravi Kumar",
      email: "ravi@x.com",
      message: "Can I change the date of my booking for Rock Night?",
    });
    expect(res.body.contact).toHaveProperty("id");
    expect(res.body.contact).toHaveProperty("created_at");

    const rows = await savedMessages();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: userId, name: "Ravi Kumar", email: "ravi@x.com" });
  });

  it("trims spaces and stores the email in lower case", async () => {
    const res = await send({ ...validBody(), name: "  Ravi Kumar  ", email: " Ravi@X.com ", message: "  Hello  " });

    expect(res.status).toBe(201);
    expect(res.body.contact).toMatchObject({ name: "Ravi Kumar", email: "ravi@x.com", message: "Hello" });
  });

  it("refuses a user_id that is not the logged-in customer's (403)", async () => {
    const res = await send({ ...validBody(), user_id: randomUUID() });

    expect(res.status).toBe(403);
    expect(await savedMessages()).toHaveLength(0);
  });

  it("refuses a request without a token (401)", async () => {
    const res = await send(validBody(), null);

    expect(res.status).toBe(401);
    expect(await savedMessages()).toHaveLength(0);
  });

  it("refuses an admin: only customers send messages (403)", async () => {
    const adminToken = generateToken({ id: userId, role: "admin" });
    const res = await send(validBody(), adminToken);

    expect(res.status).toBe(403);
  });

  it("refuses a customer whose account no longer exists (401)", async () => {
    const goneId = randomUUID();
    const res = await send({ ...validBody(), user_id: goneId }, generateToken({ id: goneId, role: "user" }));

    expect(res.status).toBe(401);
    expect(await savedMessages()).toHaveLength(0);
  });

  it.each(["user_id", "name", "email", "message"])("rejects a message without %s (400)", async (field) => {
    const body: Record<string, string> = validBody();
    delete body[field];
    const res = await send(body);

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty(field);
    expect(await savedMessages()).toHaveLength(0);
  });

  it.each([
    ["user_id", "not-a-uuid"],
    ["email", "not-an-email"],
    ["name", "   "],
    ["name", "a".repeat(101)],
    ["message", "   "],
    ["message", "a".repeat(2001)],
  ])("rejects an invalid %s (400)", async (field, value) => {
    const res = await send({ ...validBody(), [field]: value });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty(field);
    expect(await savedMessages()).toHaveLength(0);
  });

  it("rejects fields it does not know, e.g. created_at (400)", async () => {
    const res = await send({ ...validBody(), created_at: "2020-01-01" });

    expect(res.status).toBe(400);
    expect(await savedMessages()).toHaveLength(0);
  });
});
