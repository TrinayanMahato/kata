import express from "express";
import authRouter from "./routes/auth.routes";

/** The Express app on its own (no database connection, no listening), so tests can use it with Supertest. */
const app = express();

app.use(express.json());

app.use("/api/auth", authRouter);

export default app;
