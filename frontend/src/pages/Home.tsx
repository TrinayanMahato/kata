import { Events } from "./Events";

/** Public landing page: a short intro, then every upcoming event below it. */
export function Home() {
  return (
    <div className="space-y-8">
      <section className="border-b border-stone-300 pb-8">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Events are better together</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
            Find your crowd. Grab your seats. Show up together.
          </h1>
          <p className="mt-3 text-base leading-7 text-stone-600">
            From packed stadiums to late-night gigs and buzzing conferences, Kata is where plans with friends begin.
            Discover what&apos;s on, book seats for your whole group in a few taps, and keep every plan in one place.
          </p>
        </div>
      </section>

      <section id="events">
        <Events />
      </section>
    </div>
  );
}
