import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api } from "../api/client";
import { Alert, Badge, Button, EmptyState, Input, PageHeader, Spinner } from "../components/ui";
import { CATEGORY_STYLES, formatDateTime, formatPrice } from "../lib/format";
import type { Booking } from "../types";

/**
 * Admin-only page: every customer's bookings, newest first, 10 at a time
 * with Load more, and a search box to show one customer's bookings by email.
 */
export function Bookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  /** What is typed in the search box. */
  const [emailInput, setEmailInput] = useState("");
  /** The email of the last successful search; Load more uses it too. Empty = all bookings. */
  const searchedEmail = useRef("");
  const [isFiltered, setIsFiltered] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  /** Shows the first 10 bookings for `email` (all bookings when empty). */
  const showFirstPage = async (email: string) => {
    setError(null);
    setEmailError(null);
    try {
      const result = await api.allBookings(1, email);
      setBookings(result.bookings);
      setPage(1);
      setHasMore(result.hasMore);
      searchedEmail.current = email;
      setIsFiltered(email !== "");
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.email) setEmailError(err.fieldErrors.email[0]);
      else setError(err instanceof ApiError ? err.message : "Could not load bookings.");
    }
  };

  useEffect(() => {
    showFirstPage("").finally(() => setLoading(false));
  }, []);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    setSearching(true);
    await showFirstPage(emailInput.trim());
    setSearching(false);
  };

  const clear = async () => {
    setEmailInput("");
    setSearching(true);
    await showFirstPage("");
    setSearching(false);
  };

  /** Adds the next 10 bookings below the table. */
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = page + 1;
      const result = await api.allBookings(next, searchedEmail.current);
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

      <form onSubmit={search} className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200" role="search">
        <label htmlFor="booking-email" className="block text-sm font-medium text-slate-700">
          Customer email
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <Input
            id="booking-email"
            type="search"
            placeholder="Search by email, e.g. priya@kata.test or priya"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            aria-invalid={emailError ? true : undefined}
            className="sm:flex-1"
          />
          <div className="flex gap-2">
            <Button type="submit" loading={searching} className="flex-1 sm:flex-none">
              Search
            </Button>
            {(isFiltered || emailInput) && (
              <Button type="button" variant="secondary" onClick={clear} disabled={searching}>
                Clear
              </Button>
            )}
          </div>
        </div>
        {emailError && <p className="mt-1.5 text-sm text-rose-600">{emailError}</p>}
        {isFiltered && !emailError && (
          <p className="mt-2 text-sm text-slate-500">
            Showing bookings for emails containing “<span className="font-medium text-slate-700">{searchedEmail.current}</span>”.
          </p>
        )}
      </form>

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
        isFiltered ? (
          <EmptyState title="No bookings for this email">Check the spelling, or clear the search to see every booking.</EmptyState>
        ) : (
          <EmptyState title="No bookings yet">Bookings appear here as soon as customers book tickets.</EmptyState>
        )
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
