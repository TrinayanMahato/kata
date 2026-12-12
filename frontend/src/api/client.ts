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

/** Sends a request to the backend, adding the JWT as "Authorization: Bearer <token>". */
async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStorage.get();
  const res = await fetch(`/api${path}`, {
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

export const api = {
  // Auth
  customerLogin: (email: string, password: string) =>
    request<{ token: string }>("/auth/customer/login", { method: "POST", body: { email, password } }),
  adminLogin: (email: string, password: string) =>
    request<{ token: string }>("/auth/admin/login", { method: "POST", body: { email, password } }),
  signup: (body: { name: string; email: string; phone: string; password: string }) =>
    request<{ user: unknown }>("/auth/signup", { method: "POST", body }),

  // Events
  upcomingEvents: (page = 1) => request<EventPage>(`/events?page=${page}`),
  searchEvents: (filters: SearchFilters, page = 1) => {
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

  // Bookings
  bookTickets: (eventId: string, tickets: number) =>
    request<{ booking: Booking }>(`/events/${eventId}/book`, { method: "POST", body: { tickets } }),
  myBookings: () => request<{ bookings: Booking[] }>("/bookings/me"),
  cancelBooking: (id: string) => request<{ booking: Booking }>(`/bookings/${id}/cancel`, { method: "POST" }),
};
