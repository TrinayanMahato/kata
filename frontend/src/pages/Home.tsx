import { Link } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { CATEGORY_STYLES } from "../lib/format";
import { CATEGORIES } from "../types";

/** Public landing page. */
export function Home() {
  const { role } = useAuth();
  const primary =
    role === "admin"
      ? { to: "/admin", label: "Go to dashboard" }
      : role === "user"
        ? { to: "/events", label: "Browse events" }
        : { to: "/events", label: "Browse events" };

  return (
    <div className="space-y-16">
      <section className="border-b border-slate-200 pb-16 pt-6 sm:pt-12">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-600">Event ticket booking</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Book seats for concerts, conferences, sports and theatre.
          </h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">
            Search upcoming events, book tickets in a few clicks and manage every booking from one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={primary.to} className="rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700">
              {primary.label}
            </Link>
            {!role && (
              <Link to="/login" className="rounded-lg px-6 py-3 font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50">
                Log in
              </Link>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-slate-900">Categories</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {CATEGORIES.map((c) => (
            <div key={c} className="rounded-xl border-l-4 border-brand-600 bg-white p-5 ring-1 ring-slate-200">
              <p className="font-semibold text-slate-900">{CATEGORY_STYLES[c].label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {[
          { title: "Find", text: "Search by name, venue, category, date or price to find exactly what you want." },
          { title: "Book", text: "Choose how many tickets you need. Seats are reserved the moment you confirm." },
          { title: "Manage", text: "See all your bookings in one place and cancel any time before the event starts." },
        ].map((step, i) => (
          <div key={step.title} className="rounded-xl bg-white p-6 ring-1 ring-slate-200">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 font-bold text-brand-600">{i + 1}</span>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
            <p className="mt-2 text-sm text-slate-600">{step.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
