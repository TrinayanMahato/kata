import { Link } from "react-router";
import { useAuth } from "../auth/AuthContext";

/** Footer shown on every page, with links grouped by topic. */
export function Footer() {
  const { role } = useAuth();

  const columns = [
    {
      title: "Explore",
      links: [
        { to: "/", label: "Home" },
        { to: "/events", label: "Upcoming Events" },
        ...(role === "user" ? [{ to: "/my-bookings", label: "My Bookings" }] : []),
      ],
    },
    {
      title: "Company",
      links: [
        { to: "/about", label: "About Us" },
        { to: "/contact", label: "Contact Us" },
      ],
    },
    {
      title: "Account",
      links: role
        ? [{ to: "/my-bookings", label: "My Account" }]
        : [
            { to: "/login", label: "Log in" },
            { to: "/signup", label: "Create an account" },
          ],
    },
  ];

  return (
    <footer className="mt-12 bg-brand-900 text-brand-100">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="col-span-2 md:col-span-1">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-sm font-black text-white">K</span>
            <span className="text-lg font-extrabold tracking-tight text-white">Kata</span>
          </Link>
          <p className="mt-2 max-w-xs text-sm leading-6 text-brand-200">
            Concerts, conferences, sports and theatre. Find an event, pick your seats and you're in.
          </p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">{column.title}</h3>
            <ul className="mt-2 space-y-1">
              {column.links.map((link) => (
                <li key={link.to + link.label}>
                  <Link to={link.to} className="text-sm text-brand-200 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:justify-between sm:px-6 lg:px-8 text-brand-300">
          <p>© {new Date().getFullYear()} Kata Event Tickets. All rights reserved.</p>
          <p>Built with React, Tailwind CSS, Express and PostgreSQL.</p>
        </div>
      </div>
    </footer>
  );
}
