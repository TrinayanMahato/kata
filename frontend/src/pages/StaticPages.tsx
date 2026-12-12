import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Alert, Button, Field, Input, PageHeader } from "../components/ui";

export function About() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="About us" subtitle="Making it simple to get to the events you care about." />
      <div className="space-y-5 rounded-2xl bg-white p-8 leading-7 text-stone-600 shadow-sm ring-1 ring-stone-200">
        <p>
          Kata is an event ticket booking platform for concerts, conferences, sports and theatre. Customers can find an
          event, choose how many tickets they need and manage their bookings in one place.
        </p>
        <p>
          Organisers manage their events from the admin dashboard: create and edit events, add seats when demand is
          high, and remove events that are no longer running.
        </p>
        <p>
          Every booking is checked on the server: seats can never be oversold, prices are fixed at the moment you book,
          and you can cancel any time before the event starts.
        </p>
      </div>
    </div>
  );
}

export function Contact() {
  const [sent, setSent] = useState(false);

  // There is no messaging backend yet, so the form only confirms on screen.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1fr_1.4fr]">
      <div>
        <PageHeader title="Contact us" subtitle="Questions about a booking or an event? We're here to help." />
        <dl className="space-y-4 text-sm text-stone-600">
          <div>
            <dt className="font-semibold text-stone-900">Email</dt>
            <dd>support@kata-events.example</dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-900">Hours</dt>
            <dd>Monday to Saturday, 10 am – 7 pm IST</dd>
          </div>
        </dl>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-stone-200">
        {sent && <Alert kind="success">Thanks! Your message has been noted.</Alert>}
        <Field label="Your name">
          <Input required />
        </Field>
        <Field label="Email">
          <Input type="email" required />
        </Field>
        <Field label="Message">
          <textarea
            required
            rows={5}
            className="block w-full rounded-lg border-0 px-3 py-2 text-sm ring-1 ring-inset ring-stone-300 focus:ring-2 focus:ring-inset focus:ring-brand-300"
          />
        </Field>
        <Button type="submit">Send message</Button>
      </form>
    </div>
  );
}

export function Unauthorized() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-6xl font-black text-brand-200">403</p>
      <h1 className="mt-4 text-2xl font-bold text-stone-900">You can't open this page</h1>
      <p className="mt-2 text-stone-500">Your account doesn't have access to it.</p>
      <Link to="/" className="mt-6 inline-block font-semibold text-brand-700 underline-offset-2 hover:underline">
        Back to home
      </Link>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-6xl font-black text-brand-200">404</p>
      <h1 className="mt-4 text-2xl font-bold text-stone-900">Page not found</h1>
      <Link to="/" className="mt-6 inline-block font-semibold text-brand-700 underline-offset-2 hover:underline">
        Back to home
      </Link>
    </div>
  );
}
