import "dotenv/config";
import { Pool } from "pg";

export const pool = new Pool({
  connectionString:
    process.env.NODE_ENV === "test"
      ? process.env.TEST_DATABASE_URL
      : process.env.DATABASE_URL,
});

export async function connectDB(): Promise<Pool> {
  await pool.query("SELECT 1");
  console.log("PostgreSQL connected");
  return pool;
}
