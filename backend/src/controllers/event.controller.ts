import { Request, Response } from "express";
import { z } from "zod";
import { pool } from "../utils/db";
import { Event } from "../models/event.model";
import { createEventSchema } from "../validators/event.validator";

/**
 * POST /api/events  (admin only)
 * Validates the body with zod, then saves the event with every seat
 * available (seats_available starts equal to total_seats).
 *   - invalid data           -> 400 with the errors for each field
 *   - event code already used -> 409
 *   - saved                  -> 201 with the event
 */
export async function createEvent(req: Request, res: Response): Promise<void> {
  const result = createEventSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: "Validation failed",
      errors: z.flattenError(result.error).fieldErrors,
    });
    return;
  }

  const { eventCode, name, venue, category, dateTime, price, totalSeats } = result.data;

  try {
    const { rows } = await pool.query<Event>(
      `INSERT INTO events (event_code, name, venue, category, date_time, price, total_seats, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
       RETURNING *`,
      [eventCode, name, venue, category, dateTime, price, totalSeats]
    );
    res.status(201).json({ event: rows[0] });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      res.status(409).json({ message: "Event code already exists" });
      return;
    }
    throw error;
  }
}

/**
 * GET /api/events  (any logged-in user)
 * Returns the upcoming events: those whose date_time is later than now,
 * soonest first. The comparison runs in the database (NOW()), so only
 * upcoming rows are ever loaded.
 */
export async function listUpcomingEvents(_req: Request, res: Response): Promise<void> {
  const { rows } = await pool.query<Event>(
    "SELECT * FROM events WHERE date_time > NOW() ORDER BY date_time ASC"
  );
  res.status(200).json({ events: rows });
}
