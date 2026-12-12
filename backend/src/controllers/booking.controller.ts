import { Response } from "express";
import { z } from "zod";
import { pool } from "../utils/db";
import { AuthRequest } from "../middleware/auth";
import { Booking } from "../models/booking.model";
import { Event } from "../models/event.model";
import { eventIdSchema } from "../validators/event.validator";
import { bookTicketsSchema, addSeatsSchema } from "../validators/booking.validator";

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
}
