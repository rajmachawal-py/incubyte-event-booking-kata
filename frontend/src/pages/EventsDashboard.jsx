import { CalendarSearch } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { BookingModal } from "../components/BookingModal";
import { EventCard } from "../components/EventCard";
import { EventFilters } from "../components/EventFilters";
import { FormAlert } from "../components/FormAlert";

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

export function EventsDashboard({ onSelectEvent }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);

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

  const handleSearch = async (filters) => {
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

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-muted">
            Browse live concerts, conferences, sports, and theatre experiences.
          </p>
        </div>
        {!loading && !error && (
          <span className="rounded-full border border-gray-200 bg-surface px-3.5 py-1 text-xs font-semibold text-muted">
            {events.length} {events.length === 1 ? "event" : "events"} shown
          </span>
        )}
      </div>

      <EventFilters onSearch={handleSearch} onReset={loadUpcomingEvents} />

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
