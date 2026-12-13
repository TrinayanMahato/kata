import { tokenStorage } from "../auth/token";
import type { Booking, Event, EventInput } from "../types";

/** An error from the API, with the per-field messages zod returned (if any). */
export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** Called when the backend says the token is no longer valid (401). Set by AuthProvider. */
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

/**
 * Where the API is. Empty locally, so requests go to /api on this site and
 * the Vite proxy passes them to the backend. Deployed, VITE_API_URL is the
 * backend's address (e.g. https://kata-api.vercel.app), set at build time.
 */
const API_URL = import.meta.env.VITE_API_URL ?? "";

/** Sends a request to the backend, adding the admin's JWT as "Authorization: Bearer <token>". */
async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStorage.get();
  const res = await fetch(`${API_URL}/api${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data.message ?? `Request failed (${res.status})`, data.errors ?? {});
  }
  return data as T;
}

/** Event search filters; empty values are left out of the query. */
export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}

/** One page of events: the API returns 10 at a time. */
export interface EventPage {
  events: Event[];
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/** One page of bookings: the API returns 10 at a time. */
export interface BookingPage {
  bookings: Booking[];
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/** The backend calls the admin portal uses. */
export const api = {
  adminLogin: (email: string, password: string) =>
    request<{ token: string }>("/auth/admin/login", { method: "POST", body: { email, password } }),

  /** Search with no filters: every event, past ones included, 10 per page. */
  /** All events, past and upcoming, that match the filters (none = every event), 10 per page. */
  allEvents: (filters: SearchFilters = {}, page = 1) => {
    const query = new URLSearchParams(
      Object.entries(filters).filter(([, value]) => value !== undefined && value !== "") as [string, string][]
    );
    query.set("page", String(page));
    return request<EventPage>(`/events/search?${query}`);
  },
  createEvent: (body: EventInput) => request<{ event: Event }>("/events", { method: "POST", body }),
  updateEvent: (id: string, body: Partial<EventInput>) =>
    request<{ event: Event }>(`/events/${id}`, { method: "PUT", body }),
  deleteEvent: (id: string) => request<{ event: Event }>(`/events/${id}`, { method: "DELETE" }),
  addSeats: (id: string, seats: number) =>
    request<{ event: Event }>(`/events/${id}/add-seats`, { method: "POST", body: { seats } }),

  /** Every customer's bookings, newest first, 10 per page; `email` keeps only customers whose email contains it. */
  allBookings: (page = 1, email = "") => {
    const query = new URLSearchParams({ page: String(page) });
    if (email) query.set("email", email);
    return request<BookingPage>(`/bookings?${query}`);
  },
};
