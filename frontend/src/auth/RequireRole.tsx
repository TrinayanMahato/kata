import { Navigate, Outlet, useLocation } from "react-router";
import type { Role } from "../types";
import { useAuth } from "./AuthContext";

/**
 * Role-based route guard.
 *   - not logged in          -> login page (then back to where they were going)
 *   - logged in, wrong role  -> "not allowed" page
 *   - allowed                -> renders the nested routes
 * The backend checks the token and role again on every request, so this
 * only controls what the user can see.
 */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { role } = useAuth();
  const location = useLocation();

  if (!role) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(role)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

/** Sends a logged-in user away from login/signup to their home page. */
export function RedirectIfLoggedIn() {
  const { role } = useAuth();
  if (role === "admin") return <Navigate to="/admin" replace />;
  if (role === "user") return <Navigate to="/events" replace />;
  return <Outlet />;
}
