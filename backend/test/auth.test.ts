import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";

/** Tests run against event_booking_test (Jest sets NODE_ENV=test). */

const newCustomer = { name: "Ravi", email: "Ravi@X.com", phone: "9000000001", password: "Secret@123" };

const register = (body: object) => request(app).post("/api/auth/register").send(body);
const login = (body: object) => request(app).post("/api/auth/login").send(body);
const adminLogin = (body: object) => request(app).post("/api/auth/admin/login").send(body);

/** The role inside a token the API returned. */
const roleIn = (token: string) => (jwt.decode(token) as { role: string }).role;

beforeEach(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const hash = await bcrypt.hash("Admin@123", 10);
  await pool.query(
    "INSERT INTO users (name, email, phone, password_hash, role) VALUES ('Asha', 'admin@x.com', '9000000000', $1, 'admin')",
    [hash]
  );
});

afterAll(async () => {
  await pool.end();
});

describe("POST /api/auth/register (customer sign-up)", () => {
  it("creates a customer and returns it without the password hash (201)", async () => {
    const res = await register(newCustomer);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: "Ravi", email: "ravi@x.com", phone: "9000000001", role: "user" });
    expect(res.body.user).not.toHaveProperty("password_hash");
  });

  it("stores only a bcrypt hash of the password, never the password", async () => {
    await register(newCustomer);

    const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = 'ravi@x.com'");
    expect(rows[0].password_hash).not.toBe(newCustomer.password);
    expect(await bcrypt.compare(newCustomer.password, rows[0].password_hash)).toBe(true);
  });

  it("always registers a customer, even if the body asks for admin", async () => {
    const res = await register({ ...newCustomer, role: "admin" });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("user");
  });

  it("rejects a second account with the same email, in any case (409)", async () => {
    await register(newCustomer);
    const res = await register({ ...newCustomer, email: "RAVI@x.COM" });

    expect(res.status).toBe(409);
  });

  it.each(["name", "email", "phone", "password"])("rejects a sign-up without %s (400)", async (field) => {
    const body: Record<string, string> = { ...newCustomer };
    delete body[field];
    const res = await register(body);

    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login (customer login)", () => {
  beforeEach(async () => {
    await register(newCustomer);
  });

  it("returns a customer token for the right email and password (200)", async () => {
    const res = await login({ email: "ravi@x.com", password: newCustomer.password });

    expect(res.status).toBe(200);
    expect(roleIn(res.body.token)).toBe("user");
  });

  it("ignores the case of the email", async () => {
    const res = await login({ email: "RAVI@X.COM", password: newCustomer.password });

    expect(res.status).toBe(200);
  });

  it("rejects a wrong password (401)", async () => {
    const res = await login({ email: "ravi@x.com", password: "wrong" });

    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty("token");
  });

  it("rejects an email that is not registered (401)", async () => {
    const res = await login({ email: "nobody@x.com", password: newCustomer.password });

    expect(res.status).toBe(401);
  });

  it("does not log in an admin: admins use /api/auth/admin/login (401)", async () => {
    const res = await login({ email: "admin@x.com", password: "Admin@123" });

    expect(res.status).toBe(401);
  });

  it("rejects a login without email or password (400)", async () => {
    expect((await login({ email: "ravi@x.com" })).status).toBe(400);
    expect((await login({ password: newCustomer.password })).status).toBe(400);
  });
});

describe("POST /api/auth/admin/login (admin portal login)", () => {
  it("returns an admin token for the admin's email and password (200)", async () => {
    const res = await adminLogin({ email: "admin@x.com", password: "Admin@123" });

    expect(res.status).toBe(200);
    expect(roleIn(res.body.token)).toBe("admin");
  });

  it("does not log in a customer (401)", async () => {
    const hash = await bcrypt.hash(newCustomer.password, 10);
    await pool.query(
      "INSERT INTO users (name, email, phone, password_hash, role) VALUES ('Ravi', 'ravi@x.com', '9000000001', $1, 'user')",
      [hash]
    );
    const res = await adminLogin({ email: "ravi@x.com", password: newCustomer.password });

    expect(res.status).toBe(401);
  });
});

describe("old auth paths", () => {
  it.each(["/api/auth/signup", "/api/auth/customer/login"])("%s no longer exists (404)", async (path) => {
    const res = await request(app).post(path).send(newCustomer);

    expect(res.status).toBe(404);
  });
});
