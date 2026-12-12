import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ApiError, api } from "../api/client";
import { Alert, Badge, Button, EmptyState, Modal, PageHeader, Spinner } from "../components/ui";
import { formatDateTime, formatPrice, hasStarted } from "../lib/format";
import type { Booking } from "../types";

/** The logged-in customer's bookings, with Cancel on those that can still be cancelled. */
export function MyBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { bookings } = await api.myBookings();
      setBookings(bookings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canCancel = (b: Booking) => b.status === "confirmed" && !hasStarted(b.event.date_time);

  const confirmCancel = async () => {
    if (!toCancel) return;
    setCancelling(true);
    setError(null);
    try {
      await api.cancelBooking(toCancel.id);
      setNotice(`Your booking for ${toCancel.event.name} was cancelled.`);
      setToCancel(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not cancel the booking.");
      setToCancel(null);
    } finally {
      setCancelling(false);
    }
  };

  const confirmed = bookings.filter((b) => b.status === "confirmed");

  return (
    <>
      <PageHeader
        title="My bookings"
        subtitle={
          bookings.length > 0
            ? `${confirmed.length} active · ${bookings.length - confirmed.length} cancelled`
            : "Your tickets will show up here."
        }
        action={
          <Link to="/events">
            <Button variant="secondary">Browse events</Button>
          </Link>
        }
      />

      {notice && (
        <div className="mb-6">
          <Alert kind="success">{notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20 text-brand-500">
          <Spinner className="h-8 w-8" />
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState title="You haven't booked anything yet">
          <Link to="/events" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
            Find an event
          </Link>
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {bookings.map((b) => {
            const cancelled = b.status === "cancelled";
            const started = hasStarted(b.event.date_time);
            return (
              <li
                key={b.id}
                className={`flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 sm:flex-row sm:items-center ${
                  cancelled ? "opacity-70" : ""
                }`}
              >
                <div className={`h-16 w-1.5 shrink-0 rounded-full ${cancelled ? "bg-stone-300" : "bg-brand-400"} max-sm:hidden`} />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-stone-900">{b.event.name}</h2>
                    {cancelled ? (
                      <Badge className="bg-stone-200 text-stone-600">Cancelled</Badge>
                    ) : started ? (
                      <Badge className="bg-stone-100 text-stone-600">Event started</Badge>
                    ) : (
                      <Badge className="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">Confirmed</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-stone-500">
                    {formatDateTime(b.event.date_time)} · {b.event.venue}
                  </p>
                  <p className="mt-1 text-xs text-stone-400">
                    Booked {formatDateTime(b.booked_at)}
                    {b.cancelled_at && ` · Cancelled ${formatDateTime(b.cancelled_at)}`}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-6 sm:justify-end">
                  <div className="text-right">
                    <p className="text-sm text-stone-500">
                      {b.tickets} × {formatPrice(b.unit_price)}
                    </p>
                    <p className="text-lg font-bold text-stone-900">{formatPrice(b.total_price)}</p>
                  </div>
                  {canCancel(b) && (
                    <Button variant="secondary" onClick={() => setToCancel(b)} className="text-rose-600">
                      Cancel
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {toCancel && (
        <Modal title="Cancel this booking?" onClose={() => setToCancel(null)}>
          <p className="text-sm text-stone-600">
            You'll give up {toCancel.tickets} ticket{toCancel.tickets > 1 ? "s" : ""} for <strong>{toCancel.event.name}</strong>.
            The seats go back on sale.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setToCancel(null)}>
              Keep booking
            </Button>
            <Button variant="danger" onClick={confirmCancel} loading={cancelling}>
              Yes, cancel
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
