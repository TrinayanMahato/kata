import { useEffect, useState } from "react";
import { ApiError, api } from "../api/client";
import { Alert, Badge, Button, EmptyState, PageHeader, Spinner } from "../components/ui";
import { CATEGORY_STYLES, formatDateTime, formatPrice } from "../lib/format";
import type { Booking } from "../types";

/** Admin-only page: every customer's bookings, newest first, 10 at a time with Load more. */
export function Bookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    api
      .allBookings(1)
      .then((result) => {
        setBookings(result.bookings);
        setHasMore(result.hasMore);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load bookings."))
      .finally(() => setLoading(false));
  }, []);

  /** Adds the next 10 bookings below the table. */
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = page + 1;
      const result = await api.allBookings(next);
      setBookings((shown) => [...shown, ...result.bookings]);
      setPage(next);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load more bookings.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <PageHeader title="Bookings" subtitle="All customer bookings across every event, newest first." />

      {error && (
        <div className="mb-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20 text-brand-600">
          <Spinner className="h-8 w-8" />
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState title="No bookings yet">Bookings appear here as soon as customers book tickets.</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3">Customer</th>
                  <th className="whitespace-nowrap px-5 py-3">Event</th>
                  <th className="whitespace-nowrap px-5 py-3">Tickets</th>
                  <th className="whitespace-nowrap px-5 py-3">Total</th>
                  <th className="whitespace-nowrap px-5 py-3">Booked</th>
                  <th className="whitespace-nowrap px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((booking) => {
                  const cancelled = booking.status === "cancelled";
                  return (
                    <tr key={booking.id} className={cancelled ? "bg-slate-50/60 text-slate-500" : ""}>
                      <td className="px-5 py-4">
                        <div className="whitespace-nowrap font-semibold text-slate-900">{booking.user.name}</div>
                        <div className="mt-1 text-xs text-slate-500">{booking.user.email}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">{booking.event.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono">{booking.event.event_code}</span>
                          <Badge className={CATEGORY_STYLES[booking.event.category].badge}>
                            {CATEGORY_STYLES[booking.event.category].label}
                          </Badge>
                          <span>{formatDateTime(booking.event.date_time)}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        {booking.tickets} × {formatPrice(booking.unit_price)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                        {formatPrice(booking.total_price)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">{formatDateTime(booking.booked_at)}</td>
                      <td className="whitespace-nowrap px-5 py-4">
                        {cancelled ? (
                          <>
                            <Badge className="bg-slate-100 text-slate-600">Cancelled</Badge>
                            {booking.cancelled_at && (
                              <div className="mt-1 text-xs">{formatDateTime(booking.cancelled_at)}</div>
                            )}
                          </>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">Confirmed</Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hasMore && (
            <div className="flex justify-center border-t border-slate-200 bg-slate-50 p-3">
              <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                Load more bookings
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
