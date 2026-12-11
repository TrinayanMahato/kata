import "dotenv/config";
import express from "express";
import { connectDB } from "./utils/db";
import { connectRedis } from "./utils/redis";
import authRouter from "./routes/auth.routes";

const PORT = Number(process.env.PORT) || 5000;

const app = express();

app.use(express.json());

app.use("/api/auth", authRouter);

/** Connects to PostgreSQL and Redis first, then starts listening. */
async function startServer(): Promise<void> {
  await connectDB();
  await connectRedis();
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

startServer().catch((error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});

export default app;
