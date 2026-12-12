import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError, api, type SearchFilters as Filters } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BookTicketsDialog } from "../components/BookTicketsDialog";
import { EventCard } from "../components/EventCard";
import { SearchFilters } from "../components/SearchFilters";
import { Alert, Button, EmptyState, PageHeader, Spinner } from "../components/ui";
import { formatPrice, hasStarted } from "../lib/format";
import type { Booking, Event } from "../types";

/** Upcoming events with search and filters. Public; guests are asked to log in when they try to book. */
export function Events() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterErrors, setFilterErrors] = useState<Record<string, string[]>>({});
  const [searching, setSearching] = useState(false);
  const [isFiltered, setIsFiltered] = useState(false);
  const [booking, setBooking] = useState<Event | null>(null);
  const [success, setSuccess] = useState<Booking | null>(null);
  const [lastFilters, setLastFilters] = useState<Filters | null>(null);

  const loadUpcoming = useCallback(async () => {
    setError(null);
    try {
      const { events } = await api.upcomingEvents();
      setEvents(events);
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
      // Without a start date, only search events that haven't happened yet.
      const query = { ...filters, dateFrom: filters.dateFrom || new Date().toISOString() };
      const { events } = await api.searchEvents(query);
      setEvents(events);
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
    // A guest goes to the login page first and comes back here afterwards.
    const onClick = () => (role === "user" ? setBooking(event) : navigate("/login", { state: { from: "/events" } }));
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
            {events.length} event{events.length > 1 ? "s" : ""} {isFiltered ? "found" : "coming up"}
          </p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} footer={bookButton(event)} />
            ))}
          </div>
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
