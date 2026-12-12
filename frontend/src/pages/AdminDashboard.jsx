import {
  Armchair,
  CalendarClock,
  CalendarDays,
  Pencil,
  Plus,
  PlusCircle,
  TicketX,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { AdminEventModal } from "../components/AdminEventModal";
import { CategoryBadge } from "../components/CategoryBadge";
import { FormAlert } from "../components/FormAlert";
import { Modal } from "../components/Modal";
import {
  formatDateTime,
  formatPrice,
  isEventUpcoming,
} from "../utils/formatters";
import { getTotalSeats } from "../utils/seatLayout";

export function AdminDashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalState, setModalState] = useState({ open: false, event: null });
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState("10");
  const [seatsError, setSeatsError] = useState("");
  const [addingSeats, setAddingSeats] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/api/events/search");
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);

  const totalEvents = events.length;
  const upcomingEvents = events.filter((e) => isEventUpcoming(e.date_time)).length;
  const totalSeats = events.reduce((sum, e) => sum + Number(e.seats_available || 0), 0);
  const soldOutEvents = events.filter((e) => e.seats_available === 0).length;

  const kpiCards = [
    {
      testId: "kpi-total-events",
      label: "Total Events",
      value: totalEvents,
      Icon: CalendarDays,
      iconClass: "text-teal-800",
    },
    {
      testId: "kpi-upcoming-events",
      label: "Upcoming Events",
      value: upcomingEvents,
      Icon: CalendarClock,
      iconClass: "text-sky-800",
    },
    {
      testId: "kpi-total-seats",
      label: "Total Seats Available",
      value: totalSeats,
      Icon: Armchair,
      iconClass: "text-teal-800",
    },
    {
      testId: "kpi-sold-out",
      label: "Sold-Out Events",
      value: soldOutEvents,
      Icon: TicketX,
      iconClass: "text-rose-700",
    },
  ];

  const handleSaved = (savedEvent, isEditing) => {
    setEvents((prev) =>
      isEditing
        ? prev.map((item) => (item.id === savedEvent.id ? savedEvent : item))
        : [...prev, savedEvent]
    );
  };

  const handleDelete = async (eventId) => {
    setError("");
    try {
      await apiRequest(`/api/events/${eventId}`, { method: "DELETE" });
      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message || "Unable to delete event.");
    }
  };

  const handleAddSeatsSubmit = async (e) => {
    e.preventDefault();
    if (!seatsTarget) return;

    const parsedSeats = Number(seatsToAdd);
    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setSeatsError("Seats to add must be a whole number >= 1.");
      return;
    }

    setSeatsError("");
    setAddingSeats(true);
    try {
      const updated = await apiRequest(`/api/events/${seatsTarget.id}/add-seats`, {
        method: "POST",
        body: JSON.stringify({ seats: parsedSeats }),
      });
      setEvents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSeatsTarget(null);
      setSeatsToAdd("10");
    } catch (err) {
      setSeatsError(err.message || "Unable to add seats.");
    } finally {
      setAddingSeats(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-surface p-6 shadow-sm">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage events, ticket pricing, and live seat inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalState({ open: true, event: null })}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-brand-hover active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>+ Add Event</span>
        </button>
      </section>

      <section aria-label="Event summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map(({ testId, label, value, Icon, iconClass }) => (
          <div
            key={testId}
            data-testid={testId}
            className="rounded-2xl border border-slate-200/80 bg-surface p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>{label}</span>
              <Icon className={`h-4 w-4 ${iconClass}`} aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-ink">
              {value}
            </p>
          </div>
        ))}
      </section>

      <FormAlert message={error} />

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Schedule</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted">
                    Loading events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-muted">
                    No events found. Click &ldquo;+ Add Event&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                events.map((event) => {
                  const upcoming = isEventUpcoming(event.date_time);
                  const capacityTotal = getTotalSeats(event);
                  const capacityPct =
                    capacityTotal > 0
                      ? Math.min(100, Math.round((event.seats_available / capacityTotal) * 100))
                      : 0;

                  return (
                    <tr key={event.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="font-mono text-xs font-semibold text-slate-500">
                          {event.event_code}
                        </div>
                        <div className="font-semibold text-ink">{event.name}</div>
                        <div className="text-xs text-muted">{event.venue}</div>
                      </td>
                      <td className="px-5 py-4">
                        <CategoryBadge category={event.category} />
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-ink">{formatDateTime(event.date_time)}</div>
                        <span className="text-xs text-muted">
                          {upcoming ? "Upcoming" : "Past"}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono font-semibold tabular-nums text-ink">
                        {formatPrice(event.ticket_price)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="space-y-1.5">
                          <span
                            className={
                              event.seats_available === 0
                                ? "inline-flex rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-rose-900"
                                : "font-mono text-xs font-semibold tabular-nums text-ink"
                            }
                          >
                            {event.seats_available === 0
                              ? `Sold Out (0 / ${capacityTotal})`
                              : `${event.seats_available} / ${capacityTotal}`}
                          </span>
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={
                                event.seats_available === 0
                                  ? "h-full rounded-full bg-rose-500"
                                  : event.seats_available <= 5
                                    ? "h-full rounded-full bg-amber-500"
                                    : "h-full rounded-full bg-emerald-600"
                              }
                              style={{ width: `${capacityPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setModalState({ open: true, event })}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-gray-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSeatsTarget(event);
                              setSeatsToAdd("10");
                              setSeatsError("");
                            }}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
                          >
                            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Add Seats</span>
                          </button>

                          {confirmDeleteId === event.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDelete(event.id)}
                                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-gray-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(event.id)}
                              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalState.open && (
        <AdminEventModal
          event={modalState.event}
          onClose={() => setModalState({ open: false, event: null })}
          onSaved={handleSaved}
        />
      )}

      {seatsTarget && (
        <Modal
          titleId="add-seats-modal-title"
          eyebrow={seatsTarget.event_code}
          title={`Add Seats — ${seatsTarget.name}`}
          subtitle={`Currently ${seatsTarget.seats_available} / ${getTotalSeats(seatsTarget)} seats remaining.`}
          closeLabel="Close add seats modal"
          onClose={() => setSeatsTarget(null)}
        >
          <form onSubmit={handleAddSeatsSubmit} className="space-y-4">
            <FormAlert message={seatsError} />
            <div>
              <label htmlFor="add-seats-input" className="block text-sm font-medium text-ink">
                Seats to Add
              </label>
              <input
                id="add-seats-input"
                type="number"
                min={1}
                step={1}
                required
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSeatsTarget(null)}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingSeats}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>{addingSeats ? "Adding..." : "Confirm Add Seats"}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}
