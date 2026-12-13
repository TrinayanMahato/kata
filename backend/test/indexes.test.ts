import { createSchema } from "../src/models/schema";
import { pool } from "../src/utils/db";

/**
 * Indexes for the queries that would otherwise read the whole table:
 * - the admin's list of all bookings, newest first, a page at a time;
 * - a customer's bookings, newest first;
 * - "contains" searches (ILIKE '%text%') on event name, venue and
 *   customer email, which need trigram (pg_trgm) GIN indexes.
 * Tests run against event_booking_test (Jest sets NODE_ENV=test).
 */

/** The CREATE INDEX statement PostgreSQL stored for an index, or undefined. */
async function indexDefinition(name: string): Promise<string | undefined> {
  const { rows } = await pool.query<{ indexdef: string }>(
    "SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname = $1",
    [name]
  );
  return rows[0]?.indexdef;
}

/**
 * The query plan for a statement, with sequential scans switched off for
 * this connection only. With the tiny test tables PostgreSQL would always
 * just read the table, so this asks: is there an index it *can* use?
 */
async function planWithoutSeqScan(sql: string, values: unknown[] = []): Promise<string> {
  const client = await pool.connect();
  try {
    await client.query("SET enable_seqscan = off");
    const { rows } = await client.query<{ "QUERY PLAN": string }>(`EXPLAIN ${sql}`, values);
    return rows.map((row) => row["QUERY PLAN"]).join("\n");
  } finally {
    await client.query("RESET enable_seqscan");
    client.release();
  }
}

beforeAll(async () => {
  await createSchema(pool);
});

afterAll(async () => {
  await pool.end();
});

describe("Bookings indexes", () => {
  it("has an index on booked_at (newest first) and id for the admin's bookings list", async () => {
    expect(await indexDefinition("bookings_booked_at_idx")).toMatch(/ON public\.bookings USING btree \(booked_at DESC, id\)/);
  });

  it("has an index on user_id and booked_at (newest first) for a customer's bookings", async () => {
    expect(await indexDefinition("bookings_user_id_booked_at_idx")).toMatch(
      /ON public\.bookings USING btree \(user_id, booked_at DESC\)/
    );
  });

  it("no longer has the user_id-only index, which the new one replaces", async () => {
    expect(await indexDefinition("bookings_user_id_idx")).toBeUndefined();
  });

  it("can read the admin's first page of bookings in order from the index, without sorting", async () => {
    const plan = await planWithoutSeqScan("SELECT * FROM bookings ORDER BY booked_at DESC, id ASC LIMIT 10");
    expect(plan).toContain("bookings_booked_at_idx");
    expect(plan).not.toMatch(/\bSort\b/);
  });

  it("can find a customer's bookings in order from the index, without sorting", async () => {
    const plan = await planWithoutSeqScan("SELECT * FROM bookings WHERE user_id = $1 ORDER BY booked_at DESC", [
      "00000000-0000-0000-0000-000000000000",
    ]);
    expect(plan).toContain("bookings_user_id_booked_at_idx");
    expect(plan).not.toMatch(/\bSort\b/);
  });
});

describe("Search (trigram) indexes", () => {
  it("has the pg_trgm extension installed", async () => {
    const { rows } = await pool.query("SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'");
    expect(rows).toHaveLength(1);
  });

  it.each([
    ["events_name_trgm_idx", "events", "name"],
    ["events_venue_trgm_idx", "events", "venue"],
    ["users_email_trgm_idx", "users", "email"],
  ])("has the trigram index %s on %s.%s", async (index, table, column) => {
    expect(await indexDefinition(index)).toMatch(
      new RegExp(`ON public\\.${table} USING gin \\(${column} gin_trgm_ops\\)`)
    );
  });

  it.each([
    ["events", "name", "events_name_trgm_idx"],
    ["events", "venue", "events_venue_trgm_idx"],
    ["users", "email", "users_email_trgm_idx"],
  ])("can use an index for a contains search on %s.%s (ILIKE '%%text%%')", async (table, column, index) => {
    const plan = await planWithoutSeqScan(`SELECT * FROM ${table} WHERE ${column} ILIKE $1`, ["%rock%"]);
    expect(plan).toContain(index);
  });
});
