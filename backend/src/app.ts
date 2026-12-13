import express, { NextFunction, Request, Response } from "express";
import authRouter from "./routes/auth.routes";
import eventRouter from "./routes/event.routes";
import bookingRouter from "./routes/booking.routes";
import contactRouter from "./routes/contact.routes";

/** The Express app on its own (no database connection, no listening), so tests can use it with Supertest. */
const app = express();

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
