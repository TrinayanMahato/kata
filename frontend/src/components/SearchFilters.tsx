import { useState, type FormEvent } from "react";
import type { SearchFilters as Filters } from "../api/client";
import { CATEGORY_STYLES } from "../lib/format";
import { CATEGORIES } from "../types";
import { Button, Field, Input, Select } from "./ui";

const EMPTY: Filters = { name: "", venue: "", category: "", dateFrom: "", dateTo: "", minPrice: "", maxPrice: "" };

/** Search and filter form: name, venue, category, date range and price range. */
export function SearchFilters({
  onSearch,
  onClear,
  errors = {},
  searching,
}: {
  onSearch: (filters: Filters) => void;
  onClear: () => void;
  errors?: Record<string, string[]>;
  searching: boolean;
}) {
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [showMore, setShowMore] = useState(false);

  const set = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(filters);
  };

  const clear = () => {
    setFilters(EMPTY);
    onClear();
  };

  return (
    <form onSubmit={submit} className="mb-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="grid gap-4 md:grid-cols-[2fr_2fr_1fr_auto] md:items-end">
        <Field label="Event name" error={errors.name}>
          <Input placeholder="e.g. Rock Night" value={filters.name} onChange={set("name")} />
        </Field>
        <Field label="Venue" error={errors.venue}>
          <Input placeholder="e.g. City Stadium" value={filters.venue} onChange={set("venue")} />
        </Field>
        <Field label="Category" error={errors.category}>
          <Select value={filters.category} onChange={set("category")}>
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_STYLES[c].label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex gap-2">
          <Button type="submit" loading={searching} className="flex-1 md:flex-none">
            Search
          </Button>
          <Button type="button" variant="ghost" onClick={() => setShowMore((s) => !s)} aria-expanded={showMore}>
            {showMore ? "Fewer filters" : "More filters"}
          </Button>
        </div>
      </div>

      {showMore && (
        <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="From date" error={errors.dateFrom}>
            <Input type="date" value={filters.dateFrom} onChange={set("dateFrom")} />
          </Field>
          <Field label="To date" error={errors.dateTo}>
            <Input type="date" value={filters.dateTo} onChange={set("dateTo")} />
          </Field>
          <Field label="Min price (₹)" error={errors.minPrice}>
            <Input type="number" min={0} placeholder="0" value={filters.minPrice} onChange={set("minPrice")} />
          </Field>
          <Field label="Max price (₹)" error={errors.maxPrice}>
            <Input type="number" min={0} placeholder="Any" value={filters.maxPrice} onChange={set("maxPrice")} />
          </Field>
        </div>
      )}

      <div className="mt-3 text-right">
        <button type="button" onClick={clear} className="text-sm font-medium text-brand-600 hover:underline">
          Clear filters
        </button>
      </div>
    </form>
  );
}
