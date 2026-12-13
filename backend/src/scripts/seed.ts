/**
 * Fills the database with demo data:  npm run db:seed
 * (NODE_ENV=test npm run db:seed fills the test database instead.)
 *
 * Creates the tables if they are missing, then adds 1 admin, 2 customers,
 * 15 events (14 upcoming, 1 already past, 1 sold out) and 11 bookings.
 * Safe to run again: users and events that already exist (same email or
 * event code) are left alone, and bookings are only added for events this
 * run created. Everything runs in one transaction, so a failure adds nothing.
 * Event dates are relative to today, so the demo always has upcoming events.
 */
import bcrypt from "bcryptjs";
import { pool } from "../utils/db";
import { createSchema } from "../models/schema";

const DEMO_USERS = [
  { name: "Asha Admin", email: "admin@kata.test", phone: "9000000001", password: "Test@1234", role: "admin" },
  { name: "Ravi Customer", email: "ravi@kata.test", phone: "9000000002", password: "Test@1234", role: "user" },
  { name: "Priya Sharma", email: "priya@kata.test", phone: "9000000003", password: "Customer@123", role: "user" },
];

/** [code, name, venue, category, days from today, price, total seats, seats available before bookings] */
const DEMO_EVENTS: [string, string, string, string, number, number, number, number][] = [
  ["ROCK-27", "Rock Night Live", "City Stadium, Kolkata", "concert", 12, 1499, 500, 500],
  ["TECH-27", "Tech Summit 2027", "Convention Centre, Bengaluru", "conference", 25, 4999, 300, 300],
  ["IPL-FINAL", "Cricket League Final", "Eden Gardens, Kolkata", "sports", 40, 2500, 1000, 1000],
  ["HAMLET", "Hamlet", "Royal Theatre, Mumbai", "theatre", 8, 899, 120, 4],
  ["JAZZ-SOLD", "Jazz Under the Stars", "Blue Note Hall, Pune", "concert", 5, 1200, 50, 0],
  ["OLD-SHOW", "Last Season Gala", "Opera House, Mumbai", "theatre", -3, 700, 80, 20],
  ["INDIE-FEST", "Indie Music Festival", "Riverside Grounds, Goa", "concert", 15, 1999, 800, 800],
  ["AI-CONF", "AI and Data Conference", "Expo Centre, Hyderabad", "conference", 18, 3499, 400, 400],
  ["FOOTY-DERBY", "Football Derby", "Salt Lake Stadium, Kolkata", "sports", 21, 999, 2000, 2000],
  ["MACBETH", "Macbeth", "Prithvi Theatre, Mumbai", "theatre", 28, 799, 150, 150],
  ["SUFI-NIGHT", "Sufi Night", "Qutub Lawns, Delhi", "concert", 33, 1599, 600, 600],
  ["DEVOPS-DAY", "DevOps Day", "Tech Park, Pune", "conference", 36, 1999, 250, 250],
  ["TENNIS-OPEN", "City Tennis Open", "Sports Complex, Chennai", "sports", 45, 1299, 700, 700],
  ["MUSICAL", "The Broadway Musical", "NCPA, Mumbai", "theatre", 50, 2999, 300, 300],
  ["EDM-BLAST", "EDM Blast", "Arena, Bengaluru", "concert", 55, 2499, 1500, 1500],
];

/** [customer email, event code, tickets, status] — oldest first. */
const DEMO_BOOKINGS: [string, string, number, "confirmed" | "cancelled"][] = [
  ["priya@kata.test", "ROCK-27", 2, "confirmed"],
  ["ravi@kata.test", "ROCK-27", 1, "confirmed"],
  ["priya@kata.test", "TECH-27", 1, "cancelled"],
  ["ravi@kata.test", "TECH-27", 3, "confirmed"],
  ["priya@kata.test", "INDIE-FEST", 2, "confirmed"],
  ["ravi@kata.test", "AI-CONF", 1, "confirmed"],
  ["priya@kata.test", "FOOTY-DERBY", 4, "confirmed"],
  ["ravi@kata.test", "FOOTY-DERBY", 2, "confirmed"],
  ["priya@kata.test", "MACBETH", 1, "confirmed"],
  ["ravi@kata.test", "SUFI-NIGHT", 2, "confirmed"],
  ["priya@kata.test", "DEVOPS-DAY", 1, "confirmed"],
];

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

async function main(): Promise<void> {
  await createSchema(pool);

  const client = await pool.connect();
  const added = { users: 0, events: 0, bookings: 0 };
  try {
    await client.query("BEGIN");

    // Users: keep an existing account with the same email, otherwise create it.
    const userIds = new Map<string, string>();
    for (const user of DEMO_USERS) {
      const existing = await client.query<{ id: string }>("SELECT id FROM users WHERE LOWER(email) = LOWER($1)", [
        user.email,
      ]);
      if (existing.rows[0]) {
        userIds.set(user.email, existing.rows[0].id);
        continue;
      }
      const hash = await bcrypt.hash(user.password, 10);
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [user.name, user.email, user.phone, hash, user.role]
      );
      userIds.set(user.email, rows[0].id);
      added.users++;
    }

    // Events: skip a code that already exists. Remember the ones created now.
    const newEventIds = new Map<string, { id: string; price: number }>();
    for (const [code, name, venue, category, days, price, totalSeats, seatsAvailable] of DEMO_EVENTS) {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (event_code) DO NOTHING
         RETURNING id`,
        [code, name, venue, category, new Date(Date.now() + days * DAY_MS), price, totalSeats, seatsAvailable]
      );
      if (rows[0]) {
        newEventIds.set(code, { id: rows[0].id, price });
        added.events++;
      }
    }

    // Bookings: only for events created in this run, so seats always add up.
    let hoursAgo = DEMO_BOOKINGS.length;
    for (const [email, code, tickets, status] of DEMO_BOOKINGS) {
      const event = newEventIds.get(code);
      const userId = userIds.get(email);
      hoursAgo--;
      if (!event || !userId) continue;
      await client.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status, booked_at, cancelled_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          userId,
          event.id,
          tickets,
          event.price,
          event.price * tickets,
          status,
          new Date(Date.now() - (hoursAgo + 1) * HOUR_MS),
          status === "cancelled" ? new Date() : null,
        ]
      );
      if (status === "confirmed") {
        await client.query("UPDATE events SET seats_available = seats_available - $1 WHERE id = $2", [
          tickets,
          event.id,
        ]);
      }
      added.bookings++;
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const { rows } = await pool.query<{ db: string }>("SELECT current_database() AS db");
  console.log(
    `Seeded "${rows[0].db}": added ${added.users} users, ${added.events} events, ${added.bookings} bookings ` +
      "(anything that already existed was kept)."
  );
  console.log("Demo logins:");
  for (const user of DEMO_USERS) {
    console.log(`  ${user.role === "admin" ? "admin   " : "customer"}  ${user.email}  /  ${user.password}`);
  }
}

main()
  .catch((error) => {
    console.error("Seeding failed, nothing was added:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
