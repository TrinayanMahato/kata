import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Brand } from "./Brand";
import { Sidebar } from "./Sidebar";

/**
 * The frame of every admin page.
 * Signed in: a fixed sidebar (a slide-in drawer on smaller screens) and the page content.
 * Signed out: only the content (the sign-in screen), centred.
 */
export function Layout() {
  const { admin } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the drawer and start at the top whenever the page changes.
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  if (!admin) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-12">
        <Outlet />
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {/* Smaller screens: top bar and slide-in sidebar */}
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Brand />
        <button
          className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 shadow-xl">
            <Sidebar onClose={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
        <footer className="border-t border-slate-200 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-10">
          © {new Date().getFullYear()} Kata Event Tickets · Admin Console
        </footer>
      </div>
    </div>
  );
}
