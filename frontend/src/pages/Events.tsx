import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ApiError, api, type EventPage, type SearchFilters as Filters } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BookTicketsDialog } from "../components/BookTicketsDialog";
import { EventCard } from "../components/EventCard";
import { SearchFilters } from "../components/SearchFilters";
import { Alert, Button, EmptyState, PageHeader, Spinner } from "../components/ui";
import { formatPrice, hasStarted } from "../lib/format";
import type { Booking, Event } from "../types";

/**
 * Without a start date, a search covers only events that haven't happened
 * yet, so the API filters out past events in the query itself.
 */
function searchPage(filters: Filters, page: number): Promise<EventPage> {
  return api.searchEvents({ ...filters, dateFrom: filters.dateFrom || new Date().toISOString() }, page);
}

/**
 * Upcoming events with search and filters, 10 at a time with "Load more".
 * Public; guests are asked to log in when they try to book.
 */
export function Events() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterErrors, setFilterErrors] = useState<Record<string, string[]>>({});
  const [searching, setSearching] = useState(false);
  const [isFiltered, setIsFiltered] = useState(false);
  const [booking, setBooking] = useState<Event | null>(null);
  const [success, setSuccess] = useState<Booking | null>(null);
  const [lastFilters, setLastFilters] = useState<Filters | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  /** Shows the first page of a new result, replacing what was on screen. */
  const showFirstPage = (result: EventPage) => {
    setEvents(result.events);
    setPage(1);
    setHasMore(result.hasMore);
  };

  const loadUpcoming = useCallback(async () => {
    setError(null);
    try {
      showFirstPage(await api.upcomingEvents(1));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  const search = useCallback(async (filters: Filters) => {
    setSearching(true);
    setError(null);
    setFilterErrors({});
    try {
      showFirstPage(await searchPage(filters, 1));
      setIsFiltered(true);
      setLastFilters(filters);
    } catch (err) {
      if (err instanceof ApiError) {
        setFilterErrors(err.fieldErrors);
        setError(err.message === "Validation failed" ? "Please check the highlighted filters." : err.message);
      } else {
        setError("Search failed. Please try again.");
      }
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    loadUpcoming();
  }, [loadUpcoming]);

  /** Adds the next 10 events (of the current search, or of the upcoming list) below the ones shown. */
  const loadMore = async () => {
    setLoadingMore(true);
    setError(null);
    try {
      const next = page + 1;
      const result = lastFilters ? await searchPage(lastFilters, next) : await api.upcomingEvents(next);
      setEvents((shown) => [...shown, ...result.events]);
      setPage(next);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load more events.");
    } finally {
      setLoadingMore(false);
    }
  };

  const refresh = () => (lastFilters ? search(lastFilters) : loadUpcoming());

  const clearFilters = () => {
    setIsFiltered(false);
    setLastFilters(null);
    setFilterErrors({});
    setLoading(true);
    loadUpcoming();
  };

  const bookButton = (event: Event) => {
    if (role === "admin") return null;
    const soldOut = event.seats_available === 0;
    const started = hasStarted(event.date_time);
    // A guest goes to the login page first and comes back to this page afterwards.
    const onClick = () => (role === "user" ? setBooking(event) : navigate("/login", { state: { from: location.pathname } }));
    return (
      <Button className="w-full" disabled={soldOut || started} onClick={onClick}>
        {started ? "Event has started" : soldOut ? "Sold out" : role === "user" ? "Book tickets" : "Log in to book"}
      </Button>
    );
  };

  return (
    <>
      <PageHeader
        title="Upcoming events"
        subtitle="Find something you'll love and book your seats in seconds."
        action={
          role === "admin" && (
            <Link to="/admin">
              <Button>Manage events</Button>
            </Link>
          )
        }
      />

      <SearchFilters onSearch={search} onClear={clearFilters} errors={filterErrors} searching={searching} />

      {success && (
        <div className="mb-6">
          <Alert kind="success">
            Booked {success.tickets} ticket{success.tickets > 1 ? "s" : ""} for {formatPrice(success.total_price)}.{" "}
            <Link to="/my-bookings" className="font-semibold underline">
              See my bookings
            </Link>
          </Alert>
        </div>
      )}
      {error && (
        <div className="mb-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20 text-brand-600">
          <Spinner className="h-8 w-8" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState title={isFiltered ? "No events match your search" : "No upcoming events yet"}>
          {isFiltered ? "Try different filters, or clear them to see everything." : "Check back soon."}
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-500">
            Showing {events.length} {isFiltered ? "matching" : "upcoming"} event{events.length > 1 ? "s" : ""}
          </p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} footer={bookButton(event)} />
            ))}
          </div>
          {hasMore && (
            <div className="mt-8 flex justify-center">
              <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                Load more events
              </Button>
            </div>
          )}
        </>
      )}

      {booking && (
        <BookTicketsDialog
          event={booking}
          onClose={() => setBooking(null)}
          onBooked={(b) => {
            setBooking(null);
            setSuccess(b);
            refresh();
          }}
        />
      )}
    </>
  );
}
