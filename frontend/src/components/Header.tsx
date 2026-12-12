import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import type { Role } from "../types";
import { Badge } from "./ui";

interface NavItem {
  to: string;
  label: string;
  /** Who sees the link: "all", "guest" (logged out) or a list of roles. */
  show: "all" | "guest" | Role[];
}

/** Links shown in the header, filtered by the logged-in user's role. */
const NAV_ITEMS: NavItem[] = [
  { to: "/events", label: "Events", show: "all" },
  { to: "/my-bookings", label: "My Bookings", show: ["user"] },
  { to: "/admin", label: "Admin Dashboard", show: ["admin"] },
  { to: "/about", label: "About Us", show: "all" },
  { to: "/contact", label: "Contact Us", show: "all" },
];

function isVisible(item: NavItem, role: Role | null): boolean {
  if (item.show === "all") return true;
  if (item.show === "guest") return role === null;
  return role !== null && item.show.includes(role);
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? "text-brand-600 bg-brand-50" : "text-slate-600 hover:text-brand-600 hover:bg-slate-50"
  }`;

export function Header() {
  const { role, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const items = NAV_ITEMS.filter((item) => isVisible(item, role));

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2" onClick={() => setMenuOpen(false)}>
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-lg font-black text-white">
            K
          </span>
          <span className="text-xl font-extrabold tracking-tight text-slate-900">Kata</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {role ? (
            <>
              <Badge className={role === "admin" ? "bg-brand-50 text-brand-700 ring-1 ring-brand-100" : "bg-slate-100 text-slate-700"}>
                {role === "admin" ? "Admin" : "Customer"}
              </Badge>
              <button
                onClick={handleLogout}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>
                Log in
              </NavLink>
              <Link
                to="/signup"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Sign up
              </Link>
            </>
          )}
        </div>

        <button
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            {menuOpen ? <path d="M6 18L18 6M6 6l12 12" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
        </button>
      </div>

      {menuOpen && (
        <nav className="space-y-1 border-t border-slate-200 px-4 pb-4 pt-2 md:hidden" aria-label="Mobile">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} className={(s) => `block ${linkClass(s)}`} onClick={() => setMenuOpen(false)}>
              {item.label}
            </NavLink>
          ))}
          {role ? (
            <button onClick={handleLogout} className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">
              Log out ({role === "admin" ? "Admin" : "Customer"})
            </button>
          ) : (
            <>
              <NavLink to="/login" className={(s) => `block ${linkClass(s)}`} onClick={() => setMenuOpen(false)}>
                Log in
              </NavLink>
              <NavLink to="/signup" className={(s) => `block ${linkClass(s)}`} onClick={() => setMenuOpen(false)}>
                Sign up
              </NavLink>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
