import { BrowserRouter, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthContext";
import { RedirectIfLoggedIn, RequireRole } from "./auth/RequireRole";
import { Layout } from "./components/Layout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Events } from "./pages/Events";
import { Home } from "./pages/Home";
import { Login } from "./pages/Login";
import { MyBookings } from "./pages/MyBookings";
import { Signup } from "./pages/Signup";
import { About, Contact, NotFound, Unauthorized } from "./pages/StaticPages";

/**
 * Routes and who may open them:
 *   public:            /, /events, /about, /contact, /login, /signup
 *   customer only:     /my-bookings
 *   admin only:        /admin
 */
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="unauthorized" element={<Unauthorized />} />

            <Route element={<RedirectIfLoggedIn />}>
              <Route path="login" element={<Login />} />
              <Route path="signup" element={<Signup />} />
            </Route>

            <Route path="events" element={<Events />} />
            <Route element={<RequireRole roles={["user"]} />}>
              <Route path="my-bookings" element={<MyBookings />} />
            </Route>
            <Route element={<RequireRole roles={["admin"]} />}>
              <Route path="admin" element={<AdminDashboard />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
