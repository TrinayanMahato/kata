import { randomUUID } from "crypto";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { redis } from "../src/utils/redis";
import { generateToken } from "../src/utils/jwt";

/**
 * When the database or Redis fails, every route answers the same generic
 * JSON 500, with no error text, SQL or stack trace, and logs the real
 * error on the server. The failures are forced with Jest spies, so no
 * data is touched.
 */

const SERVER_ERROR = { message: "Server error. Please try again." };
const SECRET_DETAIL = "relation users does not exist at secret_host:5432";

const userId = randomUUID();
const customerToken = generateToken({ id: userId, role: "user" });
const adminToken = generateToken({ id: randomUUID(), role: "admin" });
const anyId = randomUUID();

const validEvent = {
  eventCode: "ROCK-2099",
  name: "Rock Night",
  venue: "City Stadium",
  category: "concert",
  dateTime: `${new Date().getFullYear() + 1}-03-15T19:30:00.000Z`,
  price: 1499.5,
  totalSeats: 200,
};

let logSpy: jest.SpyInstance;

beforeEach(() => {
  logSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  (jest.spyOn(pool, "query") as jest.SpyInstance).mockRejectedValue(new Error(SECRET_DETAIL));
  (jest.spyOn(pool, "connect") as jest.SpyInstance).mockRejectedValue(new Error(SECRET_DETAIL));
  jest.spyOn(redis, "set").mockRejectedValue(new Error(SECRET_DETAIL));
  jest.spyOn(redis, "get").mockRejectedValue(new Error(SECRET_DETAIL));
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(async () => {
  await pool.end();
});

type Method = "get" | "post" | "put" | "delete";

const routes: [string, Method, string, object | undefined, string | undefined][] = [
  ["admin login", "post", "/api/auth/admin/login", { email: "admin@x.com", password: "Admin@123" }, undefined],
  ["customer login", "post", "/api/auth/login", { email: "ravi@x.com", password: "Secret@123" }, undefined],
  ["register", "post", "/api/auth/register", { name: "Ravi", email: "ravi@x.com", phone: "9000000001", password: "Secret@123" }, undefined],
  ["send-code", "post", "/api/auth/send-code", { email: "ravi@x.com" }, undefined],
  ["verify-code", "post", "/api/auth/verify-code", { email: "ravi@x.com", code: "123456" }, undefined],
  ["list events", "get", "/api/events", undefined, undefined],
  ["search events", "get", "/api/events/search?name=rock", undefined, undefined],
  ["create event", "post", "/api/events", validEvent, adminToken],
  ["update event", "put", `/api/events/${anyId}`, { name: "Rock Night 2" }, adminToken],
  ["delete event", "delete", `/api/events/${anyId}`, undefined, adminToken],
  ["book tickets", "post", `/api/events/${anyId}/book`, { tickets: 1 }, customerToken],
  ["add seats", "post", `/api/events/${anyId}/add-seats`, { seats: 5 }, adminToken],
  ["all bookings", "get", "/api/bookings", undefined, adminToken],
  ["my bookings", "get", "/api/bookings/me", undefined, customerToken],
  ["cancel booking", "post", `/api/bookings/${anyId}/cancel`, undefined, customerToken],
  ["contact", "post", "/api/contact", { user_id: userId, name: "Ravi", email: "ravi@x.com", message: "Hello" }, customerToken],
];

describe("a failing database or Redis gives one generic JSON 500", () => {
  it.each(routes)("%s", async (_name, method, path, body, token) => {
    let req = request(app)[method](path);
    if (token) req = req.set("Authorization", `Bearer ${token}`);
    const res = body ? await req.send(body) : await req;

    expect(res.status).toBe(500);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual(SERVER_ERROR);
    expect(res.text).not.toContain("secret_host");
    expect(logSpy).toHaveBeenCalled();
  });
});

describe("a broken JSON body", () => {
  it("gets a JSON 400, not Express's HTML error page", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": "ravi@x.com", ');

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ message: "Invalid JSON" });
  });
});
