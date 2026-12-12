import type { Category } from "../types";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

/** "1499.50" -> "₹1,499.50" */
export function formatPrice(value: string | number): string {
  return rupees.format(Number(value));
}

/** "Sat, 15 Mar 2027, 7:30 pm" in the user's own time zone. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function hasStarted(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

/** ISO string -> value for <input type="datetime-local"> (local time, no seconds). */
export function toDateTimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Label and (neutral) badge style for each category. */
export const CATEGORY_STYLES: Record<Category, { badge: string; label: string }> = {
  concert: { badge: "bg-slate-100 text-slate-700", label: "Concert" },
  conference: { badge: "bg-slate-100 text-slate-700", label: "Conference" },
  sports: { badge: "bg-slate-100 text-slate-700", label: "Sports" },
  theatre: { badge: "bg-slate-100 text-slate-700", label: "Theatre" },
};
