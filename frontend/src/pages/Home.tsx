import { Link } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Events } from "./Events";

/** Public landing page: a short intro, then every upcoming event below it. */
export function Home() {
  const { role } = useAuth();

  return (
    <div className="space-y-14">
      <section className="border-b border-slate-300 pb-14 pt-6 sm:pt-12">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Event ticket booking</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Book seats for concerts, conferences, sports and theatre.
          </h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            Search upcoming events, book tickets in a few clicks and manage every booking from one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {role === "admin" ? (
              <Link to="/admin" className="rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700">
                Go to dashboard
              </Link>
            ) : (
              <a href="#events" className="rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700">
                Browse events
              </a>
            )}
          </div>
        </div>
      </section>

      <section id="events" className="scroll-mt-24">
        <Events />
      </section>
    </div>
  );
}
