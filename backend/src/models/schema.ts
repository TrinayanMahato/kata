/**
 * Creates (or drops) all tables.
 *
 * First the pg_trgm extension (trigram indexes for "contains" searches,
 * used by the users and events tables). Then tables are created in dependency order — users and events first, then
 * bookings (which references both) and contact_messages (which references
 * users) — inside one transaction, so a failure
 * leaves the database unchanged. Every statement uses IF NOT EXISTS, so
 * running it again is safe.
 *
 * Run from the command line:
 *   npm run db:schema        -> main database
 *   npm run db:schema:test   -> test database
 */
import { Pool } from "pg";
import { pool as defaultPool } from "../utils/db";
import { createUsersTable } from "./user.model";
import { createEventsTable } from "./event.model";
import { createBookingsTable } from "./booking.model";
import { createContactMessagesTable } from "./contact.model";

/**
 * pg_trgm splits text into 3-letter pieces so a GIN index can answer
 * ILIKE '%text%' searches; a normal (btree) index can't when the pattern
 * starts with %. It ships with PostgreSQL and is a trusted extension, so
 * the database owner can enable it.
 */
const enableTrigramSearch = "CREATE EXTENSION IF NOT EXISTS pg_trgm;";

export async function createSchema(pool: Pool = defaultPool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(enableTrigramSearch);
    await client.query(createUsersTable);
    await client.query(createEventsTable);
    await client.query(createBookingsTable);
    await client.query(createContactMessagesTable);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


