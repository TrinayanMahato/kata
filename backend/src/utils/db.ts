import "dotenv/config";
import { Pool } from "pg";

export const pool = new Pool({
  connectionString:
    process.env.NODE_ENV === "test"
      ? process.env.TEST_DATABASE_URL
      : process.env.DATABASE_URL,
  // On Vercel every function instance has its own pool, so each keeps a
  // single connection to stay under the database's connection limit.
  max: process.env.VERCEL ? 1 : 10,
});

export async function connectDB(): Promise<Pool> {
  await pool.query("SELECT 1");
  console.log("PostgreSQL connected");
  return pool;
}
