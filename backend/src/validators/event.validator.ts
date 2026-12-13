import { z } from "zod";
import { EVENT_CATEGORIES } from "../models/event.model";

/** Rules for the body of POST /api/events. */
export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, "Event code is required").max(50),
  name: z.string().trim().min(1, "Name is required").max(200),
  venue: z.string().trim().min(1, "Venue is required").max(200),
  category: z.enum(EVENT_CATEGORIES, {
    message: `Category must be one of: ${EVENT_CATEGORIES.join(", ")}`,
  }),
  dateTime: z.iso
    .datetime({ offset: true, message: "dateTime must be an ISO date-time, e.g. 2027-03-15T19:30:00Z" })
    .refine((value) => new Date(value) > new Date(), "Event date must be in the future"),
  price: z.number({ message: "Price must be a number" }).min(0, "Price cannot be negative").max(99999999.99),
  totalSeats: z
    .number({ message: "Total seats must be a number" })
    .int("Total seats must be a whole number")
    .min(1, "Total seats must be at least 1"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

/** Query-string values arrive as text; an empty value (e.g. ?name=) counts as "not given". */
export const optionalParam = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const searchText = z.string().trim().min(1).max(200);

/** A plain date (2027-03-15) or a full ISO date-time (2027-03-15T19:30:00Z). */
const dateParam = z.union([z.iso.date(), z.iso.datetime({ offset: true })], {
  message: "Must be a date (YYYY-MM-DD) or an ISO date-time",
});

const priceParam = z.coerce
  .number({ message: "Must be a number" })
  .min(0, "Cannot be negative");

/**
 * Events are returned 9 at a time (3 full rows of the customer site's
 * 3-column grid); ?page=2 gives the next 9.
 */
export const PAGE_SIZE = 9;

/** Which page of results to return: a whole number from 1; defaults to 1 when not given. */
export const pageParam = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce
    .number({ message: "Page must be a number" })
    .int("Page must be a whole number")
    .min(1, "Page must be 1 or more")
    .default(1)
);

/** Rules for the query parameters of GET /api/events. */
export const listEventsSchema = z.object({ page: pageParam });

/** Rules for the query parameters of GET /api/events/search. Every filter is optional. */
export const searchEventsSchema = z
  .object({
    name: optionalParam(searchText),
    venue: optionalParam(searchText),
    category: optionalParam(
      z.enum(EVENT_CATEGORIES, { message: `Category must be one of: ${EVENT_CATEGORIES.join(", ")}` })
    ),
    dateFrom: optionalParam(dateParam),
    dateTo: optionalParam(dateParam),
    minPrice: optionalParam(priceParam),
    maxPrice: optionalParam(priceParam),
    page: pageParam,
  })
  .superRefine((query, ctx) => {
    if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
      ctx.addIssue({ code: "custom", path: ["minPrice"], message: "minPrice cannot be greater than maxPrice" });
    }
    if (query.dateFrom && query.dateTo && new Date(query.dateFrom) > new Date(query.dateTo)) {
      ctx.addIssue({ code: "custom", path: ["dateFrom"], message: "dateFrom cannot be after dateTo" });
    }
  });

export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;

/** An event id in the URL must be a UUID. */
export const eventIdSchema = z.uuid({ message: "Invalid event id" });

/**
 * Rules for the body of PUT /api/events/:id: the same rules as create, but
 * every field is optional (only the fields sent are changed). Unknown
 * fields such as seatsAvailable are rejected, and the body can't be empty.
 */
export const updateEventSchema = createEventSchema
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "Send at least one field to update" });

export type UpdateEventInput = z.infer<typeof updateEventSchema>;
