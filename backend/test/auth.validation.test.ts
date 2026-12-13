import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";

/**
 * zod validation on the auth routes: bad input is refused with 400 and
 * per-field errors before anything is saved, sent or looked up.
 * Tests run against event_booking_test (Jest sets NODE_ENV=test).
 */

const valid = { name: "Ravi", email: "ravi@x.com", phone: "9000000001", password: "Secret@123" };

const post = (path: string, body: object) => request(app).post(`/api/auth${path}`).send(body);

async function userCount() {
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM users");
  return rows[0].n as number;
}

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/auth/register validation", () => {
  it.each([
    ["email", "not-an-email"],
    ["email", `${"a".repeat(250)}@x.com`],
    ["phone", "x"],
    ["phone", "12345"],
    ["phone", "90000000011"],
    ["password", "Short1"],
    ["password", "a".repeat(73)],
    ["name", "   "],
    ["name", "a".repeat(101)],
    ["name", { first: "Ravi" }],
    ["password", ["Secret@123"]],
    ["email", 42],
  ])("rejects an invalid %s (400) and saves nothing", async (field, value) => {
    const res = await post("/register", { ...valid, [field]: value });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty(field);
    expect(await userCount()).toBe(0);
  });

  it("trims the name and accepts a valid sign-up (201)", async () => {
    const res = await post("/register", { ...valid, name: "  Ravi  " });

    expect(res.status).toBe(201);
    expect(res.body.user.name).toBe("Ravi");
  });
});

describe("POST /api/auth/login and /api/auth/admin/login validation", () => {
  it.each(["/login", "/admin/login"])("%s rejects an email that is not an email (400)", async (path) => {
    const res = await post(path, { email: "not-an-email", password: "Secret@123" });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("email");
  });

  it.each(["/login", "/admin/login"])("%s rejects fields of the wrong type (400)", async (path) => {
    const res = await post(path, { email: ["ravi@x.com"], password: { value: "Secret@123" } });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("email");
    expect(res.body.errors).toHaveProperty("password");
  });

  it.each(["/login", "/admin/login"])("%s rejects a password longer than 72 characters (400)", async (path) => {
    const res = await post(path, { email: "ravi@x.com", password: "a".repeat(73) });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("password");
  });
});

describe("POST /api/auth/send-code and /api/auth/verify-code validation", () => {
  it.each([{}, { email: "not-an-email" }, { email: 12345 }])(
    "send-code rejects %j without sending anything (400)",
    async (body) => {
      const res = await post("/send-code", body);

      expect(res.status).toBe(400);
      expect(res.body.errors).toHaveProperty("email");
    }
  );

  it.each([
    ["code", { email: "ravi@x.com", code: "12ab56" }],
    ["code", { email: "ravi@x.com", code: "12345" }],
    ["code", { email: "ravi@x.com" }],
    ["email", { email: "not-an-email", code: "123456" }],
  ])("verify-code rejects a bad %s (400)", async (field, body) => {
    const res = await post("/verify-code", body);

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty(field);
  });
});
