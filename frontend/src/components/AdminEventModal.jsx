import { CalendarPlus, Save } from "lucide-react";
import { useState } from "react";

import { apiRequest } from "../api/client";
import { EVENT_CATEGORIES, normalizeCategory } from "../utils/formatters";
import { FormAlert } from "./FormAlert";
import { Modal } from "./Modal";

function toLocalDateTimeInput(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function AdminEventModal({ event, onClose, onSaved }) {
  const isEditing = Boolean(event);

  const [eventCode, setEventCode] = useState(event?.event_code ?? "");
  const [name, setName] = useState(event?.name ?? "");
  const [venue, setVenue] = useState(event?.venue ?? "");
  const [category, setCategory] = useState(() =>
    normalizeCategory(event?.category, "Concert")
  );
  const [dateTime, setDateTime] = useState(() =>
    toLocalDateTimeInput(event?.date_time)
  );
  const [ticketPrice, setTicketPrice] = useState(
    event?.ticket_price !== undefined ? String(event.ticket_price) : ""
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    event?.seats_available !== undefined ? String(event.seats_available) : ""
  );
  const [totalSeats, setTotalSeats] = useState(
    event?.total_seats !== undefined ? String(event.total_seats) : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const parsedDate = new Date(dateTime);
    if (!dateTime || Number.isNaN(parsedDate.getTime())) {
      setError("Please select a valid event date and time.");
      return;
    }

    setSubmitting(true);

    const payload = {
      event_code: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      date_time: parsedDate.toISOString(),
      ticket_price: Number(ticketPrice),
      seats_available: Number(seatsAvailable),
      ...(totalSeats.trim() !== "" ? { total_seats: Number(totalSeats) } : {}),
    };

    try {
      const saved = await apiRequest(
        isEditing ? `/api/events/${event.id}` : "/api/events",
        {
          method: isEditing ? "PUT" : "POST",
          body: JSON.stringify(payload),
        }
      );
      onSaved?.(saved, isEditing);
      onClose?.();
    } catch (err) {
      setError(err.message || "Unable to save event.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      titleId="admin-event-modal-title"
      eyebrow={isEditing ? event.event_code : "NEW EVENT"}
      title={isEditing ? "Edit Event" : "Create New Event"}
      subtitle={
        isEditing
          ? "Update schedule, pricing, or seat capacity."
          : "Publish a new event for ticket bookings."
      }
      closeLabel="Close event modal"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormAlert message={error} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="admin-event-code" className="block text-sm font-medium text-ink">
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CONC-2026-10"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="admin-event-category" className="block text-sm font-medium text-ink">
              Category
            </label>
            <select
              id="admin-event-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
            >
              {EVENT_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="admin-event-name" className="block text-sm font-medium text-ink">
            Event Name
          </label>
          <input
            id="admin-event-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Summer Jazz Showcase"
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="admin-event-venue" className="block text-sm font-medium text-ink">
            Venue
          </label>
          <input
            id="admin-event-venue"
            type="text"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="City Auditorium"
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="admin-event-datetime" className="block text-sm font-medium text-ink">
            Date &amp; Time
          </label>
          <input
            id="admin-event-datetime"
            type="datetime-local"
            required
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="admin-event-price" className="block text-sm font-medium text-ink">
              Ticket Price
            </label>
            <input
              id="admin-event-price"
              type="number"
              required
              min="0"
              step="0.01"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              placeholder="49.99"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="admin-event-seats" className="block text-sm font-medium text-ink">
              Seats Available
            </label>
            <input
              id="admin-event-seats"
              type="number"
              required
              min="0"
              step="1"
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              placeholder="150"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="admin-event-total-seats" className="block text-sm font-medium text-ink">
              Total Capacity
            </label>
            <input
              id="admin-event-total-seats"
              type="number"
              min="0"
              step="1"
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
              placeholder="Auto"
              className="input-field"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            {isEditing ? (
              <Save className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Event"}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
