import { CalendarSearch, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { BookingModal } from "../components/BookingModal";
import { CategoryIcon } from "../components/CategoryBadge";
import { EventCard } from "../components/EventCard";
import { EventFilters } from "../components/EventFilters";
import { FormAlert } from "../components/FormAlert";
import { EVENT_CATEGORIES } from "../utils/formatters";

function categoryPillClass(isSelected) {
  return isSelected
    ? "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150"
    : "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-gray-100";
}

function buildSearchParams(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    if (key === "start_date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      params.set(key, `${value}T00:00:00Z`);
    } else if (key === "end_date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      params.set(key, `${value}T23:59:59Z`);
    } else {
      params.set(key, value);
    }
  }
  return params;
}

const DETAIL_FILTER_KEYS = [
  "name",
  "venue",
  "min_price",
  "max_price",
  "start_date",
  "end_date",
];

function countActiveDetailedFilters(filters) {
  return DETAIL_FILTER_KEYS.filter((key) => Boolean(filters[key])).length;
}

function filtersToggleClass(isOpen, hasActiveFilters) {
  if (hasActiveFilters || isOpen) {
    return "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-emerald-500 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 shadow-sm transition-colors duration-150 hover:bg-emerald-100";
  }
  return "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-gray-100";
}

export function EventsDashboard({ onSelectEvent }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [activeFilters, setActiveFilters] = useState({});
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const fetchEvents = useCallback(async (endpoint, fallbackError) => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(endpoint);
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || fallbackError);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUpcomingEvents = useCallback(
    () => fetchEvents("/api/events", "Could not load upcoming events."),
    [fetchEvents]
  );

  useEffect(() => {
    loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  const runFilteredSearch = async (filters) => {
    setActiveFilters(filters);
    const params = buildSearchParams(filters);
    if (params.toString() === "") {
      await loadUpcomingEvents();
      return;
    }
    await fetchEvents(
      `/api/events/search?${params.toString()}`,
      "Search failed. Please refine your filters."
    );
  };

  const handleReset = async () => {
    setActiveFilters({});
    setIsFiltersOpen(false);
    await loadUpcomingEvents();
  };

  const handleFilterSubmit = async (filters) => {
    setIsFiltersOpen(false);
    await runFilteredSearch(filters);
  };

  const handleCategoryPillClick = async (category) => {
    const nextFilters = { ...activeFilters };
    if (category) {
      nextFilters.category = category;
    } else {
      delete nextFilters.category;
    }
    await runFilteredSearch(nextFilters);
  };

  const handleBookClick = (event) => {
    setSelectedEvent(event);
    onSelectEvent?.(event);
  };

  const handleBookingSuccess = (booking) => {
    if (!booking?.event) return;
    setEvents((prev) =>
      prev.map((item) => (item.id === booking.event_id ? booking.event : item))
    );
  };

  const activeCategory = activeFilters.category || "";

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-muted">
            Browse movies, concerts, sports, conferences, theatre, and comedy shows.
          </p>
        </div>
        {!loading && !error && (
          <span className="rounded-full border border-gray-200 bg-surface px-3.5 py-1 text-xs font-semibold text-muted">
            {events.length} {events.length === 1 ? "event" : "events"} shown
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Quick category filter"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={activeCategory === ""}
            onClick={() => handleCategoryPillClick("")}
            className={categoryPillClass(activeCategory === "")}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            <span>All</span>
          </button>

          {EVENT_CATEGORIES.map((category) => {
            const isSelected = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleCategoryPillClick(category)}
                className={categoryPillClass(isSelected)}
              >
                <CategoryIcon category={category} className="h-4 w-4" />
                <span>{category}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-expanded={isFiltersOpen}
          aria-controls="event-filters-panel"
          onClick={() => setIsFiltersOpen((prev) => !prev)}
          className={filtersToggleClass(
            isFiltersOpen,
            countActiveDetailedFilters(activeFilters) > 0
          )}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Filters</span>
          {countActiveDetailedFilters(activeFilters) > 0 && (
            <>
              {" "}
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                ({countActiveDetailedFilters(activeFilters)})
              </span>
            </>
          )}
        </button>
      </div>

      <div id="event-filters-panel">
        <EventFilters
          isOpen={isFiltersOpen}
          initialValues={activeFilters}
          selectedCategory={activeCategory}
          onSearch={handleFilterSubmit}
          onReset={handleReset}
        />
      </div>

      <FormAlert message={error} />

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-64 animate-pulse rounded-2xl border border-gray-200 bg-surface p-6"
            />
          ))}
        </div>
      ) : events.length === 0 && !error ? (
        <section className="rounded-2xl border border-dashed border-gray-300 bg-surface p-12 text-center">
          <CalendarSearch className="mx-auto h-10 w-10 text-muted" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-ink">No matching events found</h2>
          <p className="mt-1 text-sm text-muted">
            Try clearing or broadening your search filters to view upcoming events.
          </p>
        </section>
      ) : (
        <section
          aria-label="Events list"
          className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleBookClick} />
          ))}
        </section>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </main>
  );
}
