import { useState } from "react";
import { ApiError, api } from "../api/client";
import { CATEGORY_STYLES, formatDateTime, formatPrice } from "../lib/format";
import type { Booking, Event } from "../types";
import { Alert, Button, Modal } from "./ui";

/**
 * Lets a customer choose how many tickets to book, then asks them to
 * confirm in a pop-up before anything is sent. Only the number of tickets
 * is sent; the backend works out the prices and the rest.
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
  const [confirming, setConfirming] = useState(false);

  const change = (delta: number) => setTickets((n) => Math.min(max, Math.max(1, n + delta)));

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const { booking } = await api.bookTickets(event.id, tickets);
      onBooked(booking);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  };

  const total = formatPrice(Number(event.price) * tickets);

  const details = [
    { label: "Date and time", value: formatDateTime(event.date_time) },
    { label: "Venue", value: event.venue },
    { label: "Price per ticket", value: formatPrice(event.price) },
  ];

  const stepButton =
    "grid h-10 w-10 place-items-center text-lg text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent";

  return (
    <Modal
      title="Book tickets"
      subtitle="Review the event and choose how many tickets you need."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => setConfirming(true)}>Book now</Button>
        </>
      }
    >
      <div className="rounded-lg border border-stone-200">
        <div className="border-b border-stone-200 px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
            {CATEGORY_STYLES[event.category].label}
          </p>
          <p className="mt-0.5 text-base font-semibold text-stone-900">{event.name}</p>
        </div>
        <dl className="divide-y divide-stone-100 text-sm">
          {details.map((row) => (
            <div key={row.label} className="flex justify-between gap-4 px-4 py-2.5">
              <dt className="text-stone-500">{row.label}</dt>
              <dd className="text-right font-medium text-stone-900">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-stone-900">Number of tickets</p>
          <p className="text-xs text-stone-500">{max} seats available</p>
        </div>
        <div className="inline-flex items-center overflow-hidden rounded-lg ring-1 ring-inset ring-stone-300">
          <button onClick={() => change(-1)} disabled={tickets <= 1} className={stepButton} aria-label="One ticket fewer">
            −
          </button>
          <input
            type="number"
            min={1}
            max={max}
            value={tickets}
            onChange={(e) => setTickets(Math.min(max, Math.max(1, Math.floor(Number(e.target.value) || 1))))}
            className="h-10 w-14 border-x border-stone-300 text-center text-sm font-semibold text-stone-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label="Number of tickets"
          />
          <button onClick={() => change(1)} disabled={tickets >= max} className={stepButton} aria-label="One ticket more">
            +
          </button>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-stone-200 pt-5">
        <span className="text-sm font-medium text-stone-700">Total</span>
        <span className="text-xl font-semibold text-stone-900">{total}</span>
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {confirming && (
        <Modal
          title="Confirm your booking"
          onClose={() => setConfirming(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={submitting}>
                Go back
              </Button>
              <Button onClick={submit} loading={submitting}>
                Yes, confirm booking
              </Button>
            </>
          }
        >
          <p className="text-sm leading-6 text-stone-600">
            You are booking{" "}
            <strong className="font-semibold text-stone-900">
              {tickets} ticket{tickets > 1 ? "s" : ""}
            </strong>{" "}
            for <strong className="font-semibold text-stone-900">{event.name}</strong> on {formatDateTime(event.date_time)}.
          </p>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-stone-50 px-4 py-3">
            <span className="text-sm font-medium text-stone-700">Total</span>
            <span className="text-lg font-semibold text-stone-900">{total}</span>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
