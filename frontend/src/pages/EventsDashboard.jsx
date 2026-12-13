import {
  CalendarSearch,
  Flame,
  LayoutGrid,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { BookingModal } from "../components/BookingModal";
import { CategoryIcon } from "../components/CategoryBadge";
import { EventCard } from "../components/EventCard";
import { EventDetailsModal } from "../components/EventDetailsModal";
import { EventFilters } from "../components/EventFilters";
import { FormAlert } from "../components/FormAlert";
import { EVENT_CATEGORIES, isEventUpcoming } from "../utils/formatters";

const TOOLBAR_PILL_BASE =
  "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm transition-all duration-200 ease-out active:scale-[0.98]";

function categoryPillClass(isSelected) {
  return isSelected
    ? `${TOOLBAR_PILL_BASE} bg-brand font-semibold text-white shadow-sm`
    : `${TOOLBAR_PILL_BASE} border border-slate-200/90 bg-surface font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-ink`;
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
    return `${TOOLBAR_PILL_BASE} border border-emerald-500 bg-emerald-50 font-semibold text-emerald-900 shadow-sm hover:bg-emerald-100`;
  }
  return `${TOOLBAR_PILL_BASE} border border-slate-200/90 bg-surface font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-ink`;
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

function EventGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="flex h-72 flex-col justify-between rounded-2xl border border-slate-200/80 bg-surface p-6 shadow-sm"
        >
          <div>
            <div className="flex justify-between border-b border-slate-100 pb-3.5">
              <div className="skeleton-shimmer h-6 w-24 rounded-md" />
              <div className="skeleton-shimmer h-6 w-20 rounded-full" />
            </div>
            <div className="mt-4 space-y-3">
              <div className="skeleton-shimmer h-6 w-3/4 rounded-lg" />
              <div className="skeleton-shimmer h-4 w-1/2 rounded-md" />
              <div className="skeleton-shimmer h-12 w-full rounded-xl" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="skeleton-shimmer h-8 w-20 rounded-lg" />
            <div className="skeleton-shimmer h-11 w-32 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EventsDashboard({ onSelectEvent }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [inspectedEvent, setInspectedEvent] = useState(null);
  const [activeFilters, setActiveFilters] = useState({});
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const activeDetailCount = countActiveDetailedFilters(activeFilters);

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
    setInspectedEvent(null);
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
  const totalAvailableSeats = events.reduce(
    (sum, item) => sum + Number(item.seats_available || 0),
    0
  );
  const lowSeatSpotlights = events.filter(
    (item) =>
      isEventUpcoming(item.date_time) &&
      item.seats_available >= 1 &&
      item.seats_available <= 5
  );

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Header Bar */}
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200/80 bg-surface p-6 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
            Live Box Office
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-muted">
            Discover movies, concerts, sports, conferences, theatre, and comedy shows.
          </p>
        </div>

        {!loading && !error && (
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold tabular-nums text-slate-700">
              Showing {events.length} {events.length === 1 ? "event" : "events"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/80 bg-teal-50/70 px-3.5 py-1.5 text-xs font-semibold tabular-nums text-teal-900">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{totalAvailableSeats} seats available</span>
            </span>
          </div>
        )}
      </section>

      {/* Conditional Filling Fast Spotlight */}
      {!loading && !error && lowSeatSpotlights.length > 0 && (
        <section
          aria-label="Filling fast events"
          className="animate-fade-slide-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 text-sm text-amber-950"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <span className="font-semibold">Filling Fast: </span>
              <span>
                {lowSeatSpotlights[0].name} has only{" "}
                <strong className="font-mono tabular-nums">
                  {lowSeatSpotlights[0].seats_available}
                </strong>{" "}
                {lowSeatSpotlights[0].seats_available === 1 ? "seat" : "seats"} left.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleBookClick(lowSeatSpotlights[0])}
            className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-sm transition-all duration-150 hover:bg-amber-100/70 active:scale-[0.98]"
          >
            Reserve {lowSeatSpotlights[0].event_code}
          </button>
        </section>
      )}

      {/* Unified Toolbar Section */}
      <section className="space-y-4 border-b border-slate-200/80 pb-5">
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
            className={filtersToggleClass(isFiltersOpen, activeDetailCount > 0)}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Filters</span>
            {activeDetailCount > 0 && (
              <>
                {" "}
                <span className="rounded-full bg-emerald-700 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-white">
                  ({activeDetailCount})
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
      </section>

      <FormAlert message={error} />

      {loading ? (
        <EventGridSkeleton />
      ) : events.length === 0 && !error ? (
        <section className="animate-fade-slide-up rounded-2xl border border-dashed border-slate-300 bg-surface p-12 text-center shadow-sm">
          <CalendarSearch className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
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
          {events.map((event, index) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={handleBookClick}
              onInspect={setInspectedEvent}
              animationDelayMs={Math.min(index, 8) * 45}
            />
          ))}
        </section>
      )}

      {inspectedEvent && (
        <EventDetailsModal
          event={inspectedEvent}
          onClose={() => setInspectedEvent(null)}
          onBook={handleBookClick}
        />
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
