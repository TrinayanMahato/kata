import { useState } from "react";
import { ApiError, api } from "../api/client";
import { formatDateTime, formatPrice } from "../lib/format";
import type { Booking, Event } from "../types";
import { Alert, Button, Modal } from "./ui";

/**
 * Lets a customer choose how many tickets to book. Only the number of
 * tickets is sent; the backend works out the prices and the rest.
 */
export function BookTicketsDialog({
  event,
  onClose,
  onBooked,
}: {
  event: Event;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}) {
  const max = event.seats_available;
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const change = (delta: number) => setTickets((n) => Math.min(max, Math.max(1, n + delta)));

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const { booking } = await api.bookTickets(event.id, tickets);
      onBooked(booking);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Book tickets · ${event.name}`} onClose={onClose}>
      <p className="text-sm text-slate-500">
        {formatDateTime(event.date_time)} · {event.venue}
      </p>

      <div className="mt-6 flex items-center justify-between rounded-xl bg-slate-50 p-4">
        <div>
          <p className="text-sm font-medium text-slate-700">Number of tickets</p>
          <p className="text-xs text-slate-500">{max} seats available</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => change(-1)}
            disabled={tickets <= 1}
            className="grid h-9 w-9 place-items-center rounded-full bg-white text-lg font-bold ring-1 ring-slate-300 hover:bg-slate-100 disabled:opacity-40"
            aria-label="One ticket fewer"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={max}
            value={tickets}
            onChange={(e) => setTickets(Math.min(max, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
            className="w-14 rounded-lg border-0 py-1.5 text-center text-lg font-bold ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-brand-500"
            aria-label="Number of tickets"
          />
          <button
            onClick={() => change(1)}
            disabled={tickets >= max}
            className="grid h-9 w-9 place-items-center rounded-full bg-white text-lg font-bold ring-1 ring-slate-300 hover:bg-slate-100 disabled:opacity-40"
            aria-label="One ticket more"
          >
            +
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between px-1 text-sm">
        <span className="text-slate-500">
          {tickets} × {formatPrice(event.price)}
        </span>
        <span className="text-lg font-bold text-slate-900">{formatPrice(Number(event.price) * tickets)}</span>
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} loading={submitting}>
          Confirm booking
        </Button>
      </div>
    </Modal>
  );
}
