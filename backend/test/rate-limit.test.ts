import bcrypt from "bcryptjs";
import request from "supertest";
import app from "../src/app";
import { pool } from "../src/utils/db";
import { redis } from "../src/utils/redis";

/**
 * Rate limiting with Redis counters (INCR + EXPIRE). Every test starts
 * with no counters (test/setup.ts). Resend is mocked so no email is sent.
 */
jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: jest.fn().mockResolvedValue({ data: { id: "test" }, error: null }) },
  })),
}));

const PASSWORD = "Secret@123";

const login = (email: string, password: string) => request(app).post("/api/auth/login").send({ email, password });
const adminLogin = (email: string, password: string) =>
  request(app).post("/api/auth/admin/login").send({ email, password });
const sendCode = (email: string) => request(app).post("/api/auth/send-code").send({ email });
const verify = (email: string, code: string) => request(app).post("/api/auth/verify-code").send({ email, code });

function expectTooMany(res: request.Response) {
  expect(res.status).toBe(429);
  expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
  expect(res.body).toHaveProperty("message");
}

beforeAll(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  const hash = await bcrypt.hash(PASSWORD, 10);
  await pool.query(
    `INSERT INTO users (name, email, phone, password_hash, role) VALUES
       ('Ravi', 'ravi@x.com', '9000000001', $1, 'user'),
       ('Asha', 'admin@x.com', '9000000000', $1, 'admin')`,
    [hash]
  );
});

afterEach(async () => {
  jest.restoreAllMocks();
  for await (const found of redis.scanIterator({ MATCH: "verify:*@rl.test", COUNT: 100 })) {
    const keys = ([] as string[]).concat(found as string | string[]);
    if (keys.length) await redis.del(keys);
  }
});

afterAll(async () => {
  await pool.query("TRUNCATE contact_messages, bookings, events, users");
  await pool.end();
});

describe("customer login: 5 failed attempts per email, 20 per IP, per 15 minutes", () => {
  it("blocks an email after 5 wrong passwords, even with the right password (429)", async () => {
    for (let i = 0; i < 5; i++) expect((await login("ravi@x.com", "wrong-pass")).status).toBe(401);

    expectTooMany(await login("ravi@x.com", "wrong-pass"));
    expectTooMany(await login("ravi@x.com", PASSWORD));
  });

  it("gives the same 429 for an email that has no account", async () => {
    for (let i = 0; i < 5; i++) expect((await login("ghost@x.com", "wrong-pass")).status).toBe(401);

    const res = await login("ghost@x.com", "wrong-pass");
    expectTooMany(res);
    expect(res.body.message).toBe("Too many failed attempts. Please try again later.");
  });

  it("a successful login clears that email's failed attempts", async () => {
    for (let i = 0; i < 4; i++) await login("ravi@x.com", "wrong-pass");
    expect((await login("ravi@x.com", PASSWORD)).status).toBe(200);

    for (let i = 0; i < 4; i++) expect((await login("ravi@x.com", "wrong-pass")).status).toBe(401);
  });

  it("does not count invalid input (400) as a failed attempt", async () => {
    for (let i = 0; i < 6; i++) expect((await login("ravi@x.com", "")).status).toBe(400);

    expect((await login("ravi@x.com", PASSWORD)).status).toBe(200);
  });

  it("blocks an IP after 20 failed logins across different emails", async () => {
    for (let i = 0; i < 20; i++) expect((await login(`user${i}@x.com`, "wrong-pass")).status).toBe(401);

    expectTooMany(await login("someone-else@x.com", "wrong-pass"));
  });
});

describe("admin login has its own counters", () => {
  it("blocks an admin email after 5 wrong passwords (429)", async () => {
    for (let i = 0; i < 5; i++) expect((await adminLogin("admin@x.com", "wrong-pass")).status).toBe(401);

    expectTooMany(await adminLogin("admin@x.com", PASSWORD));
  });

  it("customer login failures do not block admin login", async () => {
    for (let i = 0; i < 5; i++) await login("admin@x.com", "wrong-pass");

    expect((await adminLogin("admin@x.com", PASSWORD)).status).toBe(200);
  });
});

describe("register: 10 sign-ups per IP per hour", () => {
  it("refuses the 11th sign-up from the same IP (429)", async () => {
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ name: `User ${i}`, email: `signup${i}@x.com`, phone: "9000000009", password: PASSWORD });
      expect(res.status).toBe(201);
    }

    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "One more", email: "signup10@x.com", phone: "9000000009", password: PASSWORD });
    expectTooMany(res);
  });
});

describe("send-code: 1 per minute and 5 per hour per email, 20 per hour per IP", () => {
  it("refuses a second code for the same email within a minute (429)", async () => {
    expect((await sendCode("a@rl.test")).status).toBe(200);

    expectTooMany(await sendCode("a@rl.test"));
  });

  it("refuses a 6th code for the same email within an hour (429)", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await sendCode("b@rl.test")).status).toBe(200);
      // Pretend a minute has passed: drop only the per-minute counter.
      for await (const found of redis.scanIterator({ MATCH: "rl:send-code-minute:*", COUNT: 100 })) {
        const keys = ([] as string[]).concat(found as string | string[]);
        if (keys.length) await redis.del(keys);
      }
    }

    expectTooMany(await sendCode("b@rl.test"));
  });

  it("refuses a 21st code from the same IP within an hour (429)", async () => {
    for (let i = 0; i < 20; i++) expect((await sendCode(`ip${i}@rl.test`)).status).toBe(200);

    expectTooMany(await sendCode("ip20@rl.test"));
  });
});

describe("verify-code: 5 wrong codes and the code is gone", () => {
  it("deletes the code after the 5th wrong guess (429), so even the right code no longer works", async () => {
    await redis.set("verify:v@rl.test", "123456", { EX: 120 });

    for (let i = 0; i < 4; i++) expect((await verify("v@rl.test", "000000")).status).toBe(400);
    const res = await verify("v@rl.test", "000000");

    expect(res.status).toBe(429);
    expect(res.body.message).toBe("Too many wrong codes. Please request a new code.");
    expect(await redis.get("verify:v@rl.test")).toBeNull();
    expect((await verify("v@rl.test", "123456")).status).toBe(410);
  });

  it("still accepts the right code after a few wrong ones (200)", async () => {
    await redis.set("verify:w@rl.test", "654321", { EX: 120 });

    for (let i = 0; i < 3; i++) expect((await verify("w@rl.test", "000000")).status).toBe(400);
    expect((await verify("w@rl.test", "654321")).status).toBe(200);
  });
});

describe("every API route: 100 requests per IP per minute", () => {
  it("refuses the 101st request in a minute (429)", async () => {
    for (let i = 0; i < 100; i++) expect((await request(app).get("/api/events")).status).toBe(200);

    const res = await request(app).get("/api/events");
    expectTooMany(res);
    expect(res.body.message).toBe("Too many requests. Please try again later.");
  });
});

describe("if Redis is down, requests still go through (fail open)", () => {
  it("still lists events and logs customers in", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(redis, "multi").mockImplementation(() => {
      throw new Error("Redis is down");
    });
    (jest.spyOn(redis, "mGet") as jest.SpyInstance).mockRejectedValue(new Error("Redis is down"));

    expect((await request(app).get("/api/events")).status).toBe(200);
    expect((await login("ravi@x.com", PASSWORD)).status).toBe(200);
  });
});
