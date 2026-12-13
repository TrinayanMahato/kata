/**
 * events table: things users can book tickets for.
 *
 * - event_code is unique: no two events may share a code.
 * - price is NUMERIC (exact decimal), never a float, so money adds up.
 *   pg returns NUMERIC as a string to avoid losing precision.
 * - seats_available can never go below 0 or above total_seats; the
 *   database enforces this, so a bug can't overbook an event.
 */

export const EVENT_CATEGORIES = ["concert", "conference", "sports", "theatre"] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/** One row of the events table, as pg returns it. */
export interface Event {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: EventCategory;
  date_time: Date;
  price: string;
  total_seats: number;
  seats_available: number;
  created_at: Date;
  updated_at: Date;
}

export const createEventsTable = `
  CREATE TABLE IF NOT EXISTS events (
    id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    event_code      VARCHAR(50)   NOT NULL UNIQUE,
    name            VARCHAR(200)  NOT NULL,
    venue           VARCHAR(200)  NOT NULL,
    category        VARCHAR(20)   NOT NULL
                    CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
    date_time       TIMESTAMPTZ   NOT NULL,
    price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    total_seats     INTEGER       NOT NULL CHECK (total_seats >= 0),
    seats_available INTEGER       NOT NULL
                    CONSTRAINT events_seats_available_check
                    CHECK (seats_available >= 0 AND seats_available <= total_seats),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS events_date_time_idx ON events (date_time);
  CREATE INDEX IF NOT EXISTS events_category_idx  ON events (category);

  -- Search matches part of the name or venue (ILIKE '%rock%').
  CREATE INDEX IF NOT EXISTS events_name_trgm_idx  ON events USING gin (name gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS events_venue_trgm_idx ON events USING gin (venue gin_trgm_ops);
`;
