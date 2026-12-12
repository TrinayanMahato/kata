import express from "express";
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

export default app;
