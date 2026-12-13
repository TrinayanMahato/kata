/**
 * bookings table: one row per successful booking.
 *
 * - Links to the user and the event by id instead of copying the user's
 *   name/email/phone, so details never go stale.
 * - unit_price is the event's price at the moment of booking, so a later
 *   price change doesn't alter old bookings; total_price = unit_price * tickets.
 * - Cancelling sets status to 'cancelled' (the row is kept as history).
 * - An event that still has bookings can't be deleted (ON DELETE RESTRICT).
 */

export type BookingStatus = "confirmed" | "cancelled";

/** One row of the bookings table, as pg returns it. */
export interface Booking {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price: string;
  total_price: string;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
}

export const createBookingsTable = `
  CREATE TABLE IF NOT EXISTS bookings (
    id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID          NOT NULL REFERENCES users(id)  ON DELETE RESTRICT,
    event_id     UUID          NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
    tickets      INTEGER       NOT NULL CHECK (tickets >= 1),
    unit_price   NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
    total_price  NUMERIC(12,2) NOT NULL,
    status       VARCHAR(10)   NOT NULL DEFAULT 'confirmed'
                 CHECK (status IN ('confirmed', 'cancelled')),
    booked_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    cancelled_at TIMESTAMPTZ,

    CONSTRAINT bookings_total_price_check
      CHECK (total_price = unit_price * tickets),
    CONSTRAINT bookings_cancelled_at_check
      CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
  );

  -- event_id: finds an event's bookings (e.g. blocking the delete of an
  -- event that still has bookings).
  CREATE INDEX IF NOT EXISTS bookings_event_id_idx ON bookings (event_id);

  -- A customer's bookings, newest first: found and ordered by one index.
  -- It also serves any lookup by user_id alone, so it replaces the old
  -- user_id-only index.
  DROP INDEX IF EXISTS bookings_user_id_idx;
  CREATE INDEX IF NOT EXISTS bookings_user_id_booked_at_idx ON bookings (user_id, booked_at DESC);

  -- The admin's list of all bookings, newest first, a page at a time:
  -- read in order from the index instead of sorting the whole table.
  CREATE INDEX IF NOT EXISTS bookings_booked_at_idx ON bookings (booked_at DESC, id);
`;
