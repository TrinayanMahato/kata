import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError, api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Alert, Button, Field, Input } from "../components/ui";

type SignupForm = { name: string; email: string; phone: string; password: string };

/**
 * Customer registration. After signing up, the customer is logged in straight away.
 * If the backend rejects a field (400 with { errors: { field: [...] } }), the
 * reason is shown under that field and cleared as soon as the field is edited.
 */
export function Signup() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<SignupForm>({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SignupForm, string[]>>>({});
  const [loading, setLoading] = useState(false);

  const set = (key: keyof SignupForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setFieldErrors((errors) => ({ ...errors, [key]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});
    try {
      const { token, user } = await api.signup(form);
      login(token, user);
      navigate("/events", { replace: true });
    } catch (err) {
      if (!(err instanceof ApiError)) {
        setError("Could not reach the server. Please try again.");
      } else if (Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
        setError("Please fix the highlighted fields.");
      } else {
        setError(err.message); // e.g. "An account with this email already exists"
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-stone-200">
        <h1 className="text-2xl font-bold text-stone-900">Create your account</h1>
        <p className="mt-1 text-sm text-stone-500">It takes a minute, then you can start booking.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label="Full name" error={fieldErrors.name}>
            <Input autoComplete="name" value={form.name} onChange={set("name")} required />
          </Field>
          <Field label="Email" error={fieldErrors.email}>
            <Input type="email" autoComplete="email" value={form.email} onChange={set("email")} required />
          </Field>
          <Field label="Phone number" error={fieldErrors.phone}>
            <Input type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} required />
          </Field>
          <Field label="Password" error={fieldErrors.password}>
            <Input type="password" autoComplete="new-password" value={form.password} onChange={set("password")} required />
          </Field>
          <Button type="submit" loading={loading} className="w-full">
            Sign up
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
