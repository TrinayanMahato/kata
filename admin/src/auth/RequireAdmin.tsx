import { Navigate, Outlet } from "react-router";
import { useAuth } from "./AuthContext";

/**
 * Shows the nested pages only to a logged-in admin; everyone else goes to
 * the login page. The backend checks the token and role again on every
 * request, so this only controls what is shown.
 */
export function RequireAdmin() {
  const { admin } = useAuth();
  return admin ? <Outlet /> : <Navigate to="/login" replace />;
}

/** Sends an admin who is already signed in from the sign-in page to the events page. */
export function RedirectIfLoggedIn() {
  const { admin } = useAuth();
  return admin ? <Navigate to="/events" replace /> : <Outlet />;
}
