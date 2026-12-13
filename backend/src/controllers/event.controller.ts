import { Request, Response } from "express";
import { z } from "zod";
import { pool } from "../utils/db";
import { Event } from "../models/event.model";
import {
  createEventSchema,
  listEventsSchema,
  searchEventsSchema,
  PAGE_SIZE,
  eventIdSchema,
  updateEventSchema,
  UpdateEventInput,
} from "../validators/event.validator";

/**
 * POST /api/events  (admin only)
 * Validates the body with zod, then saves the event with every seat
 * available (seats_available starts equal to total_seats).
 *   - invalid data           -> 400 with the errors for each field
 *   - event code already used -> 409
 *   - saved                  -> 201 with the event
 */
export async function createEvent(req: Request, res: Response): Promise<void> {
  try {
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
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * Sends one page of events. The query asked for PAGE_SIZE + 1 rows: if the
 * extra row came back there is another page, and it is not sent.
 */
function sendPage(res: Response, rows: Event[], page: number): void {
  res.status(200).json({
    events: rows.slice(0, PAGE_SIZE),
    page,
    pageSize: PAGE_SIZE,
    hasMore: rows.length > PAGE_SIZE,
  });
}

/**
 * GET /api/events?page=  (public)
 * Returns the upcoming events (date_time later than now), soonest first,
 * 10 per page. The filtering and paging run in the database (NOW(), LIMIT,
 * OFFSET), so only the rows for the requested page are ever loaded.
 */
export async function listUpcomingEvents(req: Request, res: Response): Promise<void> {
  try {
    const result = listEventsSchema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({
        message: "Validation failed",
        errors: z.flattenError(result.error).fieldErrors,
      });
      return;
    }

    const { page } = result.data;
    const { rows } = await pool.query<Event>(
      "SELECT * FROM events WHERE date_time > NOW() ORDER BY date_time ASC, id ASC LIMIT $1 OFFSET $2",
      [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]
    );
    sendPage(res, rows, page);
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/** Escapes the LIKE wildcards % and _ (and the escape character itself) so they match literally. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * GET /api/events/search?name=&venue=&category=&dateFrom=&dateTo=&minPrice=&maxPrice=&page=
 * (public)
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
 * Results are sorted soonest first, 10 per page (?page=2 for the next 10).
 */
export async function searchEvents(req: Request, res: Response): Promise<void> {
  try {
    const result = searchEventsSchema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({
        message: "Validation failed",
        errors: z.flattenError(result.error).fieldErrors,
      });
      return;
    }

    const { name, venue, category, dateFrom, dateTo, minPrice, maxPrice, page } = result.data;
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
    values.push(PAGE_SIZE + 1, (page - 1) * PAGE_SIZE);
    const limit = `$${values.length - 1}`;
    const offset = `$${values.length}`;
    const { rows } = await pool.query<Event>(
      `SELECT * FROM events ${where} ORDER BY date_time ASC, id ASC LIMIT ${limit} OFFSET ${offset}`,
      values
    );

    sendPage(res, rows, page);
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/** Which database column each updatable request field writes to. */
const UPDATABLE_COLUMNS: Record<keyof UpdateEventInput, string> = {
  eventCode: "event_code",
  name: "name",
  venue: "venue",
  category: "category",
  dateTime: "date_time",
  price: "price",
  totalSeats: "total_seats",
};

/**
 * PUT /api/events/:id  (admin only)
 * Updates only the fields sent. The SET clause is built from the
 * validated fields, with every value passed as a $n parameter.
 *
 * When totalSeats changes, seats_available moves by the same amount, so
 * seats already booked stay booked; the database refuses a total lower
 * than the booked seats (seats_available would go below 0).
 *   - invalid id                       -> 400
 *   - invalid body                     -> 400 with per-field errors
 *   - totalSeats below booked seats    -> 400
 *   - no event with this id            -> 404
 *   - event code used by another event -> 409
 *   - updated                          -> 200 with the event
 */
export async function updateEvent(req: Request, res: Response): Promise<void> {
  try {
    const idResult = eventIdSchema.safeParse(req.params.id);
    if (!idResult.success) {
      res.status(400).json({ message: "Invalid event id" });
      return;
    }

    const result = updateEventSchema.safeParse(req.body);
    if (!result.success) {
      const { formErrors, fieldErrors } = z.flattenError(result.error);
      res.status(400).json({ message: "Validation failed", errors: { ...fieldErrors, ...(formErrors.length ? { body: formErrors } : {}) } });
      return;
    }

    const assignments: string[] = [];
    const values: unknown[] = [];

    for (const [field, value] of Object.entries(result.data) as [keyof UpdateEventInput, unknown][]) {
      if (value === undefined) continue;
      values.push(value);
      const placeholder = `$${values.length}`;
      const column = UPDATABLE_COLUMNS[field];
      assignments.push(`${column} = ${placeholder}`);
      if (field === "totalSeats") {
        // Keep booked seats booked: available seats change by the same amount as the total.
        assignments.push(`seats_available = seats_available + (${placeholder} - total_seats)`);
      }
    }
    assignments.push("updated_at = NOW()");
    values.push(idResult.data);

    try {
      const { rows } = await pool.query<Event>(
        `UPDATE events SET ${assignments.join(", ")} WHERE id = $${values.length} RETURNING *`,
        values
      );

      if (rows.length === 0) {
        res.status(404).json({ message: "Event not found" });
        return;
      }
      res.status(200).json({ event: rows[0] });
    } catch (error) {
      const { code, constraint } = error as { code?: string; constraint?: string };
      if (code === "23505") {
        res.status(409).json({ message: "Event code already exists" });
        return;
      }
      if (code === "23514" && constraint === "events_seats_available_check") {
        res.status(400).json({ message: "Total seats cannot be lower than the seats already booked" });
        return;
      }
      throw error;
    }
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}

/**
 * DELETE /api/events/:id  (admin only)
 * Validates the id, then deletes the event and returns it.
 * An event that still has bookings can't be deleted: the bookings table
 * references it with ON DELETE RESTRICT, so the database refuses.
 *   - invalid id             -> 400
 *   - no event with this id  -> 404
 *   - event has bookings     -> 409
 *   - deleted                -> 200 with the deleted event
 */
export async function deleteEvent(req: Request, res: Response): Promise<void> {
  try {
    const idResult = eventIdSchema.safeParse(req.params.id);
    if (!idResult.success) {
      res.status(400).json({ message: "Invalid event id" });
      return;
    }

    try {
      const { rows } = await pool.query<Event>("DELETE FROM events WHERE id = $1 RETURNING *", [idResult.data]);

      if (rows.length === 0) {
        res.status(404).json({ message: "Event not found" });
        return;
      }
      res.status(200).json({ message: "Event deleted", event: rows[0] });
    } catch (error) {
      // 23001 = RESTRICT violation: bookings still reference this event.
      if ((error as { code?: string }).code === "23001") {
        res.status(409).json({ message: "Event has bookings and cannot be deleted" });
        return;
      }
      throw error;
    }
  } catch (error) {
    // Any failure (database, Redis, email...): log it here, answer a generic message.
    console.error(error);
    res.status(500).json({ message: "Server error. Please try again." });
  }
}
