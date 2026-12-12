import { Events } from "./Events";

/** Public landing page: a short intro, then every upcoming event below it. */
export function Home() {
  return (
    <div className="space-y-8">
      <section className="border-b border-stone-300 pb-8">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Event ticket booking</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Book seats for concerts, conferences, sports and theatre.
          </h1>
          <p className="mt-3 text-base leading-7 text-stone-600">
            Search upcoming events, book tickets in a few clicks and manage every booking from one place.
          </p>
        </div>
      </section>

      <section id="events">
        <Events />
      </section>
    </div>
  );
}
