import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthContext";
import { RedirectIfLoggedIn, RequireAdmin } from "./auth/RequireAdmin";
import { Layout } from "./components/Layout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Bookings } from "./pages/Bookings";
import { Login } from "./pages/Login";

/**
 * Routes:
 *   /login  admin login (logged-in admins are sent to the dashboard)
 *   /       dashboard: add, edit, delete events and add seats (admins only)
 *   /bookings  every customer's bookings, 10 at a time (admins only)
 *   other   sent to the dashboard (or to /login when logged out)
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
              <Route index element={<AdminDashboard />} />
              <Route path="bookings" element={<Bookings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
