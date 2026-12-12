import { Request, Response } from "express";
import { z } from "zod";
import { pool } from "../utils/db";
import { Event } from "../models/event.model";
import { createEventSchema, searchEventsSchema } from "../validators/event.validator";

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

/** Escapes the LIKE wildcards % and _ (and the escape character itself) so they match literally. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * GET /api/events/search?name=&venue=&category=&dateFrom=&dateTo=&minPrice=&maxPrice=
 * (any logged-in user)
 *
 * Validates the query parameters with zod, then builds the WHERE clause
 * from only the filters that were given. User input never goes into the
 * SQL text: each value is added to `values` and referenced by its
 * placeholder ($1, $2, ...), so pg sends it separately from the query.
 *
 *   name, venue        -> part of the text, case-insensitive (ILIKE)
 *   category           -> exact match
 *   dateFrom / dateTo  -> date_time inside the range; a plain dateTo
 *                         (YYYY-MM-DD) includes that whole day (UTC)
 *   minPrice/maxPrice  -> price inside the range, inclusive
 * Results are sorted soonest first.
 */
export async function searchEvents(req: Request, res: Response): Promise<void> {
  const result = searchEventsSchema.safeParse(req.query);
  if (!result.success) {
    res.status(400).json({
      message: "Validation failed",
      errors: z.flattenError(result.error).fieldErrors,
    });
    return;
  }

  const { name, venue, category, dateFrom, dateTo, minPrice, maxPrice } = result.data;
  const conditions: string[] = [];
  const values: unknown[] = [];

  /** Adds one condition; "?" is replaced by the value's placeholder number. */
  const addFilter = (condition: string, value: unknown) => {
    values.push(value);
    conditions.push(condition.replace("?", `$${values.length}`));
  };

  if (name) addFilter("name ILIKE ?", `%${escapeLike(name)}%`);
  if (venue) addFilter("venue ILIKE ?", `%${escapeLike(venue)}%`);
  if (category) addFilter("category = ?", category);
  if (dateFrom) addFilter("date_time >= ?", new Date(dateFrom));
  if (dateTo) {
    const isPlainDate = /^\d{4}-\d{2}-\d{2}$/.test(dateTo);
    if (isPlainDate) addFilter("date_time < ?", new Date(new Date(dateTo).getTime() + DAY_MS));
    else addFilter("date_time <= ?", new Date(dateTo));
  }
  if (minPrice !== undefined) addFilter("price >= ?", minPrice);
  if (maxPrice !== undefined) addFilter("price <= ?", maxPrice);

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await pool.query<Event>(
    `SELECT * FROM events ${where} ORDER BY date_time ASC`,
    values
  );

  res.status(200).json({ events: rows });
}
