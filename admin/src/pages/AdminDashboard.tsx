import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api, type SearchFilters as Filters } from "../api/client";
import { EventForm } from "../components/EventForm";
import { SearchFilters } from "../components/SearchFilters";
import { Alert, Badge, Button, EmptyState, Field, Input, Modal, PageHeader, Spinner } from "../components/ui";
import { CATEGORY_STYLES, formatDateTime, formatPrice, hasStarted } from "../lib/format";
import type { Event, EventInput } from "../types";

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; event: Event }
  | { kind: "delete"; event: Event }
  | { kind: "seats"; event: Event }
  | null;

/**
 * Admin-only page: all events (past and upcoming, 10 at a time) with search
 * and filters, and create, edit, delete and add-seats.
 */
export function AdminDashboard() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  /** Filters of the last search; kept so Load more and reloads after an edit use them too. */
  const filters = useRef<Filters>({});
  const [isFiltered, setIsFiltered] = useState(false);
  const [filterErrors, setFilterErrors] = useState<Record<string, string[]>>({});
  const [searching, setSearching] = useState(false);

  /** Loads the first 10 events matching the current filters (no filters includes past events). */
  const load = useCallback(async () => {
    try {
      const result = await api.allEvents(filters.current, 1);
      setEvents(result.events);
      setPage(1);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Runs a search; only a valid search replaces the current filters. */
  const search = async (next: Filters) => {
    setSearching(true);
    setError(null);
    setNotice(null);
    setFilterErrors({});
    try {
      const result = await api.allEvents(next, 1);
      setEvents(result.events);
      setPage(1);
      setHasMore(result.hasMore);
      filters.current = next;
      setIsFiltered(Object.values(next).some((value) => value));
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
  };

  const clearFilters = () => {
    setFilterErrors({});
    setError(null);
    filters.current = {};
    setIsFiltered(false);
    load();
  };

  const done = async (message: string) => {
    setDialog(null);
    setError(null);
    setNotice(message);
    await load();
  };

  /** Adds the next 10 events below the table. */
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = page + 1;
      const result = await api.allEvents(filters.current, next);
      setEvents((shown) => [...shown, ...result.events]);
      setPage(next);
      setHasMore(result.hasMore);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load more events.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Events"
        subtitle="Create events, update their details and add seats when demand is high."
        action={
          <Button onClick={() => setDialog({ kind: "create" })}>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            New event
          </Button>
        }
      />

      <SearchFilters onSearch={search} onClear={clearFilters} errors={filterErrors} searching={searching} />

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
        <div className="flex justify-center py-20 text-brand-600">
          <Spinner className="h-8 w-8" />
        </div>
      ) : events.length === 0 ? (
        isFiltered ? (
          <EmptyState title="No events match these filters">Try different filters, or clear them to see every event.</EmptyState>
        ) : (
          <EmptyState title="No events yet">Create your first event with the “New event” button.</EmptyState>
        )
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3">Event</th>
                  <th className="whitespace-nowrap px-5 py-3">Date</th>
                  <th className="whitespace-nowrap px-5 py-3">Price</th>
                  <th className="whitespace-nowrap px-5 py-3">Seats left</th>
                  <th className="whitespace-nowrap px-5 py-3">Status</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => {
                  const started = hasStarted(event.date_time);
                  return (
                    <tr key={event.id} className={started ? "bg-slate-50/60 text-slate-500" : ""}>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">{event.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono">{event.event_code}</span>
                          <Badge className={CATEGORY_STYLES[event.category].badge}>{CATEGORY_STYLES[event.category].label}</Badge>
                          <span>{event.venue}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">{formatDateTime(event.date_time)}</td>
                      <td className="whitespace-nowrap px-5 py-4">{formatPrice(event.price)}</td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="font-medium text-slate-900">{event.seats_available}</span>
                        <span className="text-slate-400"> / {event.total_seats}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        {started ? (
                          <Badge className="bg-slate-100 text-slate-600 ring-1 ring-slate-200">Past</Badge>
                        ) : event.seats_available === 0 ? (
                          <Badge className="bg-rose-50 text-rose-700 ring-1 ring-rose-100">Sold out</Badge>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">On sale</Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button variant="secondary" className="px-3 py-1.5 text-xs" disabled={started} onClick={() => setDialog({ kind: "seats", event })}>
                            Add seats
                          </Button>
                          <Button variant="secondary" className="px-3 py-1.5 text-xs" disabled={started} onClick={() => setDialog({ kind: "edit", event })}>
                            Edit
                          </Button>
                          <Button variant="ghost" className="px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50" onClick={() => setDialog({ kind: "delete", event })}>
                            Delete
                          </Button>
                        </div>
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
                Load more events
              </Button>
            </div>
          )}
        </div>
      )}

      {dialog?.kind === "create" && (
        <Modal title="New event" onClose={() => setDialog(null)}>
          <EventForm
            onCancel={() => setDialog(null)}
            onSubmit={async (input: EventInput) => {
              const { event } = await api.createEvent(input);
              await done(`Created “${event.name}”.`);
            }}
          />
        </Modal>
      )}

      {dialog?.kind === "edit" && (
        <Modal title={`Edit · ${dialog.event.name}`} onClose={() => setDialog(null)}>
          <EventForm
            event={dialog.event}
            onCancel={() => setDialog(null)}
            onSubmit={async (input: EventInput) => {
              const { event } = await api.updateEvent(dialog.event.id, input);
              await done(`Saved changes to “${event.name}”.`);
            }}
          />
        </Modal>
      )}

      {dialog?.kind === "delete" && (
        <DeleteDialog event={dialog.event} onClose={() => setDialog(null)} onDeleted={() => done(`Deleted “${dialog.event.name}”.`)} />
      )}

      {dialog?.kind === "seats" && (
        <AddSeatsDialog
          event={dialog.event}
          onClose={() => setDialog(null)}
          onAdded={(e, n) => done(`Added ${n} seats to “${e.name}” (${e.seats_available} now available).`)}
        />
      )}
    </>
  );
}

function DeleteDialog({ event, onClose, onDeleted }: { event: Event; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await api.deleteEvent(event.id);
      onDeleted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete the event.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal title="Delete this event?" onClose={onClose}>
      <p className="text-sm text-slate-600">
        <strong>{event.name}</strong> ({event.event_code}) will be removed permanently. Events that already have bookings
        can't be deleted.
      </p>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Keep event
        </Button>
        <Button variant="danger" onClick={confirm} loading={deleting}>
          Delete
        </Button>
      </div>
    </Modal>
  );
}

function AddSeatsDialog({
  event,
  onClose,
  onAdded,
}: {
  event: Event;
  onClose: () => void;
  onAdded: (event: Event, seats: number) => void;
}) {
  const [seats, setSeats] = useState("50");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const n = seats === "" ? NaN : Number(seats);
      const { event: updated } = await api.addSeats(event.id, n);
      onAdded(updated, n);
    } catch (err) {
      if (err instanceof ApiError) setError(err.fieldErrors.seats?.[0] ?? err.message);
      else setError("Could not add seats.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Add seats · ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Currently {event.seats_available} of {event.total_seats} seats available.
        </p>
        <Field label="Seats to add">
          <Input type="number" min={1} step={1} value={seats} onChange={(e) => setSeats(e.target.value)} autoFocus />
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Add seats
          </Button>
        </div>
      </form>
    </Modal>
  );
}
