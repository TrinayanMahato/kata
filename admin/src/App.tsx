import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthContext";
import { RedirectIfLoggedIn, RequireAdmin } from "./auth/RequireAdmin";
import { Layout } from "./components/Layout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Bookings } from "./pages/Bookings";
import { Login } from "./pages/Login";

/**
 * Routes:
 *   /login     admin sign-in (signed-in admins are sent to /events)
 *   /events    all events with filters: add, edit, delete, add seats (admins only)
 *   /bookings  every customer's bookings, 10 at a time (admins only)
 *   other      sent to /events (or to /login when signed out)
 */
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route element={<RedirectIfLoggedIn />}>
              <Route path="login" element={<Login />} />
            </Route>
            <Route element={<RequireAdmin />}>
              <Route index element={<Navigate to="/events" replace />} />
              <Route path="events" element={<AdminDashboard />} />
              <Route path="bookings" element={<Bookings />} />
            </Route>
            <Route path="*" element={<Navigate to="/events" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
