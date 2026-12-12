import { z } from "zod";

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
