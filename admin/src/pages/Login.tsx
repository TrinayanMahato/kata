import { useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { ApiError, api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Brand } from "../components/Brand";
import { Alert, Button, Field, Input } from "../components/ui";

/** What the console is for, shown on the brand panel. */
const FEATURES: { title: string; text: string; icon: ReactNode }[] = [
  {
    title: "Events",
    text: "Create, edit and remove events, with unique codes and dates.",
    icon: <path d="M8 3v3m8-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z" />,
  },
  {
    title: "Seats",
    text: "Add seats when demand is high; sold-out and past events are flagged.",
    icon: <path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M4 11h16v4H4zM6 15v4m12-4v4" />,
  },
  {
    title: "Bookings",
    text: "See every customer booking, newest first, and search by email.",
    icon: <path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Zm9 0v10" />,
  },
];

/**
 * Admin sign-in: calls the admin login endpoint and stores the token.
 * Large screens: a dark brand panel on the left and the form on the right.
 * Smaller screens: the form alone, with the brand above it.
 */
export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { token } = await api.adminLogin(email, password);
      login(token);
      navigate("/events", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel (large screens only) */}
      <aside className="relative hidden w-[46%] max-w-2xl flex-col justify-between overflow-hidden bg-slate-900 p-12 lg:flex">
        <div
          className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative">
          <Brand dark />
        </div>

        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-500">Admin console</p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-white">
            Run every event, seat and booking from one place.
          </h2>
          <ul className="mt-10 space-y-6">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/5 ring-1 ring-white/10">
                  <svg
                    className="h-5 w-5 text-brand-500"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {feature.icon}
                  </svg>
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{feature.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-400">{feature.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} Kata Event Tickets · Internal use only</p>
      </aside>

      {/* Sign-in form */}
      <main className="flex flex-1 flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in to the admin console</h1>
          <p className="mt-2 text-sm text-slate-500">Use the administrator account you were given.</p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            {error && <Alert>{error}</Alert>}

            <Field label="Email">
              <Input
                type="email"
                autoComplete="username"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="py-2.5"
                autoFocus
                required
              />
            </Field>

            <div>
              <label htmlFor="admin-password" className="mb-1 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="py-2.5 pr-16"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  className="absolute inset-y-0 right-0 rounded-r-lg px-3 text-xs font-semibold text-slate-500 hover:text-slate-800
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <Button type="submit" loading={loading} className="w-full py-2.5">
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="mt-8 flex gap-3 rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-500 ring-1 ring-inset ring-slate-200">
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <p>
              Restricted to authorised staff. After 5 failed attempts, sign-in for that account is paused for 15 minutes.
              Need access? Ask your system administrator.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
