import { z } from "zod";
import { optionalParam, pageParam } from "./event.validator";

/** The admin's bookings list is returned 10 bookings at a time. */
export const BOOKINGS_PAGE_SIZE = 10;

/**
 * Rules for the body of POST /api/events/:id/book.
 * The customer only sends how many tickets they want. Everything else
 * (event, user, prices, status, dates) is set by the backend, so any
 * other field in the body is rejected.
 */
export const bookTicketsSchema = z
  .object({
    tickets: z
      .number({ message: "Tickets must be a number" })
      .int("Tickets must be a whole number")
      .min(1, "Book at least 1 ticket"),
  })
  .strict();

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

/**
 * Rules for the body of POST /api/events/:id/add-seats.
 * Only the number of seats to add is accepted (1 to 100000 per request).
 */
export const addSeatsSchema = z
  .object({
    seats: z
      .number({ message: "Seats must be a number" })
      .int("Seats must be a whole number")
      .min(1, "Add at least 1 seat")
      .max(100000, "You can add at most 100000 seats at a time"),
  })
  .strict();

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;

/**
 * Rules for the query parameters of GET /api/bookings: an optional customer
 * email (or part of one) to filter by, and which page of 10 to return.
 */
export const listBookingsSchema = z.object({
  email: optionalParam(z.string().trim().min(1).max(254, "Email must be at most 254 characters")),
  page: pageParam,
});

/** A booking id in the URL must be a UUID. */
export const bookingIdSchema = z.uuid({ message: "Invalid booking id" });
