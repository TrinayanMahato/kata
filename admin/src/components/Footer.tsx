import { Link } from "react-router";

/** Same footer as the customer portal, with the admin portal's links. */
export function Footer() {
  const columns = [
    {
      title: "Admin portal",
      links: [
        { to: "/", label: "Dashboard" },
        { to: "/bookings", label: "Bookings" },
      ],
    },
  ];

  return (
    <footer className="mt-16 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-lg font-black text-white">K</span>
            <span className="text-xl font-extrabold tracking-tight text-white">Kata</span>
          </Link>
          <p className="mt-4 text-sm leading-6 text-slate-400">
            Admin portal for managing events and seeing every booking.
          </p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">{column.title}</h3>
            <ul className="mt-4 space-y-2">
              {column.links.map((link) => (
                <li key={link.to + link.label}>
                  <Link to={link.to} className="text-sm text-slate-400 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Kata Event Tickets. All rights reserved.</p>
          <p>Built with React, Tailwind CSS, Express and PostgreSQL.</p>
        </div>
      </div>
    </footer>
  );
}
