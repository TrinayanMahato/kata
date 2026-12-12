import { NavLink, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Brand } from "./Brand";

/** Outline icon paths (24×24, stroke). */
const ICONS = {
  events: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
  bookings:
    "M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z",
  signOut: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  close: "M6 18L18 6M6 6l12 12",
};

function Icon({ path }: { path: string }) {
  return (
    <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The admin portal's pages. */
const NAV_ITEMS = [
  { to: "/events", label: "Events", icon: ICONS.events },
  { to: "/bookings", label: "Bookings", icon: ICONS.bookings },
];

/** Dark sidebar: brand, navigation and the signed-in account with Sign out. */
export function Sidebar({ onClose }: { onClose?: () => void }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-full flex-col bg-slate-900">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Brand dark />
        {onClose && (
          <button onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close menu">
            <Icon path={ICONS.close} />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-6" aria-label="Main">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Manage</p>
        <ul className="mt-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={isActive ? "text-brand-500" : ""}>
                      <Icon path={item.icon} />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-700 text-xs font-semibold text-white">A</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white">Administrator</p>
            <p className="text-xs text-slate-400">Signed in</p>
          </div>
        </div>
        <button
          onClick={signOut}
          className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <Icon path={ICONS.signOut} />
          Sign out
        </button>
      </div>
    </div>
  );
}
