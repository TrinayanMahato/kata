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
