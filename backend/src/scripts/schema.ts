/**
 * Creates any missing tables (safe to run again).
 *   npm run db:schema        -> the main database (DATABASE_URL)
 *   npm run db:schema:test   -> the test database (TEST_DATABASE_URL)
 */
import { pool } from "../utils/db";
import { createSchema } from "../models/schema";

async function main(): Promise<void> {
  await createSchema(pool);
  const { rows } = await pool.query<{ db: string }>("SELECT current_database() AS db");
  console.log(`Tables are ready in "${rows[0].db}".`);
}

main()
  .catch((error) => {
    console.error("Could not create the tables:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
