import { Response } from "express";
import { z } from "zod";
import { pool } from "../utils/db";
import { escapeLike } from "../utils/escapeLike";
import { AuthRequest } from "../middleware/auth";
import { Booking } from "../models/booking.model";
import { Event } from "../models/event.model";
import { eventIdSchema } from "../validators/event.validator";
import {
  bookTicketsSchema,
  addSeatsSchema,
  bookingIdSchema,
  listBookingsSchema,
  BOOKINGS_PAGE_SIZE,
} from "../validators/booking.validator";

/**
 * POST /api/events/:id/book  { "tickets": n }  (customers only)
 *
 * The customer sends only the number of tickets. The backend sets the
 * rest: the event from the URL, the user from the token, unit_price from
 * the event's current price, total_price = unit_price x tickets, status
 * 'confirmed', booked_at now and cancelled_at null.
 *
 * Both steps run in one transaction:
 *   1. take the seats, but only if the event has not started and has
 *      enough seats left (a single conditional UPDATE, so two customers
 *      can never book the same last seats);
 *   2. store the booking.
 * If anything fails, both are undone.
 *   - invalid id / invalid body      -> 400
 *   - event has already started      -> 400
 *   - no event with this id          -> 404
 *   - not enough seats / sold out    -> 409
 *   - booked                         -> 201 with the booking
 */
export async function bookTickets(req: AuthRequest, res: Response): Promise<void> {
  try {
    const idResult = eventIdSchema.safeParse(req.params.id);
    if (!idResult.success) {
      res.status(400).json({ message: "Invalid event id" });
      return;
    }

    const result = bookTicketsSchema.safeParse(req.body);
    if (!result.success) {
      const { formErrors, fieldErrors } = z.flattenError(result.error);
      res.status(400).json({
        message: "Validation failed",
        errors: { ...fieldErrors, ...(formErrors.length ? { body: formErrors } : {}) },
      });
      return;
    }

    const eventId = idResult.data;
    const { tickets } = result.data;
    const userId = req.user!.id;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Step 1: take the seats only if the event is upcoming and has enough left.
      const seatUpdate = await client.query<{ price: string }>(
        `UPDATE events
           SET seats_available = seats_available - $1
         WHERE id = $2 AND date_time > NOW() AND seats_available >= $1
         RETURNING price`,
        [tickets, eventId]
      );

      if (seatUpdate.rows.length === 0) {
        await client.query("ROLLBACK");
        // Nothing was updated: find out why, to send a clear error.
        const { rows } = await client.query<{ date_time: Date; seats_available: number }>(
          "SELECT date_time, seats_available FROM events WHERE id = $1",
          [eventId]
        );
        const event = rows[0];
        if (!event) {
          res.status(404).json({ message: "Event not found" });
        } else if (event.date_time <= new Date()) {
          res.status(400).json({ message: "This event has already started and can no longer be booked" });
        } else {
          res.status(409).json({ message: `Only ${event.seats_available} seats available` });
        }
        return;
      }

      // Step 2: store the booking at the event's current price.
      const unitPrice = seatUpdate.rows[0].price;
      const { rows } = await client.query<Booking>(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price)
         VALUES ($1, $2, $3::int, $4::numeric, $4::numeric * $3::int)
         RETURNING *`,
        [userId, eventId, tickets, unitPrice]
      );

      await client.query("COMMIT");
      res.status(201).json({ booking: rows[0] });
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23503") {
        // The user in the token no longer exists.
        res.status(401).json({ message: "Your account no longer exists" });
        return;
      }
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * POST /api/events/:id/add-seats  { "seats": n }  (admins only)
 * Adds n seats to both total_seats and seats_available, so seats already
 * booked stay booked. One UPDATE does it, and only for an event that has
 * not started yet.
 *   - invalid id / invalid body   -> 400
 *   - event has already started   -> 400
 *   - no event with this id       -> 404
 *   - seats added                 -> 200 with the event
 */
export async function addSeats(req: AuthRequest, res: Response): Promise<void> {
  try {
    const idResult = eventIdSchema.safeParse(req.params.id);
    if (!idResult.success) {
      res.status(400).json({ message: "Invalid event id" });
      return;
    }

    const result = addSeatsSchema.safeParse(req.body);
    if (!result.success) {
      const { formErrors, fieldErrors } = z.flattenError(result.error);
      res.status(400).json({
        message: "Validation failed",
        errors: { ...fieldErrors, ...(formErrors.length ? { body: formErrors } : {}) },
      });
      return;
    }

    const eventId = idResult.data;
    const { seats } = result.data;

    const { rows } = await pool.query<Event>(
      `UPDATE events
          SET total_seats = total_seats + $1,
              seats_available = seats_available + $1,
              updated_at = NOW()
        WHERE id = $2 AND date_time > NOW()
        RETURNING *`,
      [seats, eventId]
    );

    if (rows.length === 0) {
      // Nothing was updated: the event is missing or has already started.
      const existing = await pool.query("SELECT 1 FROM events WHERE id = $1", [eventId]);
      if (existing.rows.length === 0) {
        res.status(404).json({ message: "Event not found" });
      } else {
        res.status(400).json({ message: "This event has already started; seats can no longer be added" });
      }
      return;
    }

    res.status(200).json({ event: rows[0] });
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * GET /api/bookings/me  (customers only)
 * Validates the user, then returns all of their bookings, newest first.
 *   1. authorize("user") has already checked the token and the role;
 *   2. the user id comes only from the token, so nobody can see another
 *      user's bookings, and the user must still exist in the database.
 * Each booking includes its event's details (name, venue, date...) so the
 * My Bookings page can show it and decide whether it can be cancelled.
 *   - user no longer exists  -> 401
 *   - otherwise              -> 200 with { bookings } (may be empty)
 */
export async function getMyBookings(req: AuthRequest, res: Response): Promise<void> {
  try {
    const userId = req.user!.id;

    const user = await pool.query("SELECT 1 FROM users WHERE id = $1", [userId]);
    if (user.rows.length === 0) {
      res.status(401).json({ message: "Your account no longer exists" });
      return;
    }

    const { rows } = await pool.query(
      `SELECT b.*,
              json_build_object(
                'id', e.id,
                'event_code', e.event_code,
                'name', e.name,
                'venue', e.venue,
                'category', e.category,
                'date_time', e.date_time
              ) AS event
         FROM bookings b
         JOIN events e ON e.id = b.event_id
        WHERE b.user_id = $1
        ORDER BY b.booked_at DESC`,
      [userId]
    );

    res.status(200).json({ bookings: rows });
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * GET /api/bookings?email=&page=  (admins only)
 * Every customer's bookings, newest first, 10 per page (?page=2 for the
 * next 10). Each booking carries who made it (id, name, email; never the
 * password hash) and its event. Cancelled bookings are included with
 * their status. LIMIT/OFFSET run in the database, so only one page of rows
 * is loaded; one extra row is fetched to know whether there is another page.
 *
 * ?email= keeps only bookings whose customer's email contains that text,
 * ignoring case. The WHERE clause is built dynamically, but every value
 * (the email, LIMIT and OFFSET) is passed as a $n parameter, never put into
 * the SQL text, so it can't change the query. % and _ in the email are
 * escaped, so they match themselves instead of acting as wildcards.
 *   - invalid page or email -> 400
 *   - otherwise             -> 200 { bookings, page, pageSize, hasMore }
 */
export async function listAllBookings(req: AuthRequest, res: Response): Promise<void> {
  try {
    const result = listBookingsSchema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({
        message: "Validation failed",
        errors: z.flattenError(result.error).fieldErrors,
      });
      return;
    }

    const { email, page } = result.data;
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (email) {
      values.push(`%${escapeLike(email)}%`);
      conditions.push(`u.email ILIKE $${values.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    values.push(BOOKINGS_PAGE_SIZE + 1, (page - 1) * BOOKINGS_PAGE_SIZE);
    const limit = `$${values.length - 1}`;
    const offset = `$${values.length}`;
    const { rows } = await pool.query(
      `SELECT b.*,
              json_build_object('id', u.id, 'name', u.name, 'email', u.email) AS user,
              json_build_object(
                'id', e.id,
                'event_code', e.event_code,
                'name', e.name,
                'venue', e.venue,
                'category', e.category,
                'date_time', e.date_time
              ) AS event
         FROM bookings b
         JOIN users u ON u.id = b.user_id
         JOIN events e ON e.id = b.event_id
        ${where}
        ORDER BY b.booked_at DESC, b.id ASC
        LIMIT ${limit} OFFSET ${offset}`,
      values
    );

    res.status(200).json({
      bookings: rows.slice(0, BOOKINGS_PAGE_SIZE),
      page,
      pageSize: BOOKINGS_PAGE_SIZE,
      hasMore: rows.length > BOOKINGS_PAGE_SIZE,
    });
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * POST /api/bookings/:id/cancel  (customers only)
 * Cancelling does not delete the row: it sets status = 'cancelled' and
 * cancelled_at = now, and gives the tickets back to the event.
 *
 *   1. validate the booking id, and the user (from the token) must exist;
 *   2. in one transaction, lock the booking (FOR UPDATE, so two cancel
 *      requests can't both succeed) and check that this user made it,
 *      that it isn't cancelled yet and that its event hasn't started;
 *   3. mark it cancelled and add its tickets back to seats_available.
 *   - invalid booking id          -> 400
 *   - event has already started   -> 400
 *   - user no longer exists       -> 401
 *   - booking made by someone else -> 403
 *   - no booking with this id     -> 404
 *   - already cancelled           -> 409
 *   - cancelled                   -> 200 with the booking
 */
export async function cancelBooking(req: AuthRequest, res: Response): Promise<void> {
  try {
    const idResult = bookingIdSchema.safeParse(req.params.id);
    if (!idResult.success) {
      res.status(400).json({ message: "Invalid booking id" });
      return;
    }
    const bookingId = idResult.data;
    const userId = req.user!.id;

    const user = await pool.query("SELECT 1 FROM users WHERE id = $1", [userId]);
    if (user.rows.length === 0) {
      res.status(401).json({ message: "Your account no longer exists" });
      return;
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Lock the booking row until this transaction ends.
      const found = await client.query<Booking & { event_date_time: Date }>(
        `SELECT b.*, e.date_time AS event_date_time
           FROM bookings b
           JOIN events e ON e.id = b.event_id
          WHERE b.id = $1
            FOR UPDATE OF b`,
        [bookingId]
      );
      const booking = found.rows[0];

      let refusal: { status: number; message: string } | null = null;
      if (!booking) refusal = { status: 404, message: "Booking not found" };
      else if (booking.user_id !== userId) refusal = { status: 403, message: "You can only cancel your own bookings" };
      else if (booking.status === "cancelled") refusal = { status: 409, message: "This booking is already cancelled" };
      else if (booking.event_date_time <= new Date())
        refusal = { status: 400, message: "This event has already started; the booking can no longer be cancelled" };

      if (refusal) {
        await client.query("ROLLBACK");
        res.status(refusal.status).json({ message: refusal.message });
        return;
      }

      const { rows } = await client.query<Booking>(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1 RETURNING *`,
        [bookingId]
      );
      await client.query("UPDATE events SET seats_available = seats_available + $1 WHERE id = $2", [
        booking!.tickets,
        booking!.event_id,
      ]);

      await client.query("COMMIT");
      res.status(200).json({ booking: rows[0] });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}
