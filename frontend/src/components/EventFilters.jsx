import { RotateCcw, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { EVENT_CATEGORIES } from "../utils/formatters";

const INITIAL_FILTERS = {
  name: "",
  venue: "",
  category: "",
  start_date: "",
  end_date: "",
  min_price: "",
  max_price: "",
};

function buildInitialFilters(initialValues, selectedCategory) {
  return {
    ...INITIAL_FILTERS,
    ...(initialValues ?? {}),
    ...(selectedCategory !== undefined ? { category: selectedCategory } : {}),
  };
}

export function EventFilters({
  selectedCategory,
  initialValues,
  isOpen = true,
  onSearch,
  onReset,
}) {
  const [filters, setFilters] = useState(() =>
    buildInitialFilters(initialValues, selectedCategory)
  );

  useEffect(() => {
    if (selectedCategory !== undefined) {
      setFilters((prev) => ({ ...prev, category: selectedCategory }));
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (initialValues !== undefined) {
      setFilters(buildInitialFilters(initialValues, selectedCategory));
    }
  }, [initialValues, isOpen, selectedCategory]);

  const handleChange = (field) => (event) => {
    setFilters((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleaned = Object.fromEntries(
      Object.entries(filters)
        .map(([key, value]) => [key, value.trim()])
        .filter(([, value]) => value !== "")
    );
    onSearch?.(cleaned);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    onReset?.();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Filter events"
      className="animate-fade-slide-up rounded-2xl border border-slate-200/80 bg-surface p-5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            value={filters.name}
            onChange={handleChange("name")}
            placeholder="Search by name..."
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="filter-venue" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue}
            onChange={handleChange("venue")}
            placeholder="Search by venue..."
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={handleChange("category")}
            className="input-field"
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="block text-xs font-semibold uppercase tracking-wide text-muted">
              Min Price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.min_price}
              onChange={handleChange("min_price")}
              placeholder="0"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="block text-xs font-semibold uppercase tracking-wide text-muted">
              Max Price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.max_price}
              onChange={handleChange("max_price")}
              placeholder="500"
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-start-date" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Start Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.start_date}
            onChange={handleChange("start_date")}
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="filter-end-date" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            End Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.end_date}
            onChange={handleChange("end_date")}
            className="input-field"
          />
        </div>

        <div className="flex items-end gap-2.5 sm:col-span-2">
          <button
            type="submit"
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-brand-hover active:scale-[0.98]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Apply Filters</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-ink shadow-sm transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>
    </form>
  );
}
