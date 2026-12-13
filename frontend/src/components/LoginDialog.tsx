import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ApiError, api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import type { AuthUser } from "../auth/token";
import { Alert, Button, Field, Input, Modal } from "./ui";

/**
 * Log-in pop-up for actions that need an account (e.g. sending a Contact
 * message). On success the customer is logged in as usual (sessionStorage)
 * and onLoggedIn gets their details, so the action can carry on.
 */
export function LoginDialog({
  subtitle,
  onClose,
  onLoggedIn,
}: {
  subtitle?: string;
  onClose: () => void;
  onLoggedIn: (user: AuthUser) => void;
}) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { token, user } = await api.customerLogin(email, password);
      login(token, user);
      onLoggedIn(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the server. Please try again.");
      setLoading(false);
    }
  };

  return (
    <Modal title="Log in to continue" subtitle={subtitle} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Email">
          <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </Field>
        <Field label="Password">
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        <Button type="submit" loading={loading} className="w-full">
          Log in
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-stone-500">
        New here?{" "}
        <Link to="/signup" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          Create an account
        </Link>
      </p>
    </Modal>
  );
}
