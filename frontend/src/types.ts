/** Shapes of the data the backend API returns. */

/** The customer site only knows customers; admins use the separate admin portal. */
export type Role = "user";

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

export interface Booking {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price: string;
  total_price: string;
  status: "confirmed" | "cancelled";
  booked_at: string;
  cancelled_at: string | null;
  event: Pick<Event, "id" | "event_code" | "name" | "venue" | "category" | "date_time">;
}
