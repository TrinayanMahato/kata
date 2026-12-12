/** Shapes of the data the backend API returns. */

export type Role = "user" | "admin";

export const CATEGORIES = ["concert", "conference", "sports", "theatre"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Event {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: Category;
  date_time: string;
  /** NUMERIC comes back from Postgres as a string, e.g. "1499.50". */
  price: string;
  total_seats: number;
  seats_available: number;
}

/** Body sent to create or update an event. */
export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  dateTime: string;
  price: number;
  totalSeats: number;
}
