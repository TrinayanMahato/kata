import { useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import { CATEGORY_STYLES, toDateTimeLocal } from "../lib/format";
import { CATEGORIES, type Category, type Event, type EventInput } from "../types";
import { Alert, Button, Field, Input, Select } from "./ui";

/** Admin form to create an event, or edit one when `event` is given. Shows the backend's field errors. */
export function EventForm({
  event,
  onSubmit,
  onCancel,
}: {
  event?: Event;
  onSubmit: (input: EventInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState({
    eventCode: event?.event_code ?? "",
    name: event?.name ?? "",
    venue: event?.venue ?? "",
    category: (event?.category ?? "concert") as Category,
    dateTime: event ? toDateTimeLocal(event.date_time) : "",
    price: event ? String(Number(event.price)) : "",
    totalSeats: event ? String(event.total_seats) : "",
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      await onSubmit({
        eventCode: values.eventCode,
        name: values.name,
        venue: values.venue,
        category: values.category,
        // datetime-local is local time; the API wants a full ISO date-time.
        dateTime: values.dateTime ? new Date(values.dateTime).toISOString() : "",
        price: values.price === "" ? NaN : Number(values.price),
        totalSeats: values.totalSeats === "" ? NaN : Number(values.totalSeats),
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setMessage(err.message === "Validation failed" ? "Please fix the highlighted fields." : err.message);
      } else {
        setMessage("Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {message && <Alert>{message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Event code" error={errors.eventCode}>
          <Input value={values.eventCode} onChange={set("eventCode")} placeholder="ROCK-2027" required />
        </Field>
        <Field label="Category" error={errors.category}>
          <Select value={values.category} onChange={set("category")}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_STYLES[c].label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Name" error={errors.name}>
        <Input value={values.name} onChange={set("name")} placeholder="Rock Night" required />
      </Field>
      <Field label="Venue" error={errors.venue}>
        <Input value={values.venue} onChange={set("venue")} placeholder="City Stadium" required />
      </Field>
      <Field label="Date and time" error={errors.dateTime}>
        <Input type="datetime-local" value={values.dateTime} onChange={set("dateTime")} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ticket price (₹)" error={errors.price}>
          <Input type="number" min={0} step="0.01" value={values.price} onChange={set("price")} placeholder="1499" required />
        </Field>
        <Field label="Total seats" error={errors.totalSeats}>
          <Input type="number" min={1} step={1} value={values.totalSeats} onChange={set("totalSeats")} placeholder="200" required />
        </Field>
      </div>
      {event && (
        <p className="text-xs text-slate-500">
          {event.total_seats - event.seats_available} seats are already booked; changing the total keeps them booked.
        </p>
      )}
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {event ? "Save changes" : "Create event"}
        </Button>
      </div>
    </form>
  );
}
