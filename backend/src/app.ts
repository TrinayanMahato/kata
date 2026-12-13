import express, { NextFunction, Request, Response } from "express";
import authRouter from "./routes/auth.routes";
import eventRouter from "./routes/event.routes";
import bookingRouter from "./routes/booking.routes";
import contactRouter from "./routes/contact.routes";
import { clientIp, rateLimit } from "./middleware/rateLimit";

/** The Express app on its own (no database connection, no listening), so tests can use it with Supertest. */
const app = express();

// On Vercel the client IP arrives in X-Forwarded-For (Vercel overwrites it,
// so it can't be faked); trust that one proxy hop so req.ip is the real IP.
// Locally the header is ignored, so nobody can fake their IP with it.
if (process.env.VERCEL) app.set("trust proxy", 1);

/**
 * CORS: deployed, the customer site and the admin portal are on other
 * domains than the API. Only the sites listed in CORS_ORIGINS
 * (comma-separated) may read responses; requests without an Origin
 * (same site, curl, the Vite proxy) get no CORS headers. Preflights are
 * answered here, before the rate limiter, so they are not counted.
 */
app.use((req, res, next) => {
  const allowedOrigins = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  }
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

// Every API route: at most 100 requests per IP per minute.
app.use("/api", rateLimit({ name: "api", limit: 100, windowSeconds: 60, key: clientIp }));

app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api/events", eventRouter);
app.use("/api/contact", contactRouter);
app.use("/api", bookingRouter);

/**
 * Safety net, after every route. Each handler catches its own failures,
 * so this only sees errors raised before a handler runs (a broken JSON
 * body) or one a future route forgets to catch. Never sends error details.
 */
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if ((error as { type?: string }).type === "entity.parse.failed") {
    res.status(400).json({ message: "Invalid JSON" });
    return;
  }
  console.error(error);
  res.status(500).json({ message: "Server error. Please try again." });
});

export default app;
