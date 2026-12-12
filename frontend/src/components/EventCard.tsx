import type { ReactNode } from "react";
import { CATEGORY_STYLES, formatDateTime, formatPrice, hasStarted } from "../lib/format";
import type { Event } from "../types";
import { Badge } from "./ui";

/** One event as a card: category, name, date, venue, price and seats left. `footer` holds the action buttons. */
export function EventCard({ event, footer }: { event: Event; footer?: ReactNode }) {
  const style = CATEGORY_STYLES[event.category];
  const started = hasStarted(event.date_time);
  const soldOut = event.seats_available === 0;
  const date = new Date(event.date_time);
  const fillPercent = event.total_seats > 0 ? Math.round(((event.total_seats - event.seats_available) / event.total_seats) * 100) : 100;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl bg-white ring-1 ring-stone-200 transition hover:shadow-md hover:ring-stone-300">
      <div className="flex items-start justify-between gap-4 border-b border-stone-100 p-5">
        <div>
          <Badge className={style.badge}>{style.label}</Badge>
          <p className="mt-2 font-mono text-xs text-stone-400">{event.event_code}</p>
        </div>
        <div className="w-14 shrink-0 overflow-hidden rounded-lg text-center ring-1 ring-brand-100">
          <div className="bg-brand-50 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
            {date.toLocaleString("en-IN", { month: "short" })}
          </div>
          <div className="py-1 text-xl font-semibold leading-none text-stone-800">{date.getDate()}</div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-semibold leading-snug text-stone-800">{event.name}</h3>
        <dl className="mt-3 space-y-1.5 text-sm text-stone-600">
          <div className="flex gap-2">
            <dt className="sr-only">When</dt>
                        <dd>{formatDateTime(event.date_time)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="sr-only">Where</dt>
                        <dd>{event.venue}</dd>
          </div>
        </dl>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-stone-500">
            <span>
              {soldOut ? "Sold out" : `${event.seats_available} of ${event.total_seats} seats left`}
            </span>
            <span>{fillPercent}% booked</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full rounded-full ${soldOut || fillPercent > 80 ? "bg-brand-500" : "bg-brand-300"}`}
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between gap-3 border-t border-stone-100 pt-4">
          <div>
            <p className="text-xs text-stone-500">per ticket</p>
            <p className="text-xl font-bold text-stone-900">{formatPrice(event.price)}</p>
          </div>
          {started && <Badge className="bg-stone-100 text-stone-600">Started</Badge>}
        </div>
        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </article>
  );
}
