import { CheckCircle2, Ticket } from "lucide-react";
import { useState } from "react";

import { apiRequest } from "../api/client";
import { formatDateTime, formatPrice } from "../utils/formatters";
import { FormAlert } from "./FormAlert";
import { Modal } from "./Modal";

export function BookingModal({ event, onClose, onSuccess }) {
  const [rawTickets, setRawTickets] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  if (!event) {
    return null;
  }

  const parsedTickets = Number(rawTickets);
  const isWholePositive =
    rawTickets.trim() !== "" &&
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1;
  const isValidRange = isWholePositive && parsedTickets <= event.seats_available;

  const validationError = isValidRange
    ? ""
    : `Please enter a whole number between 1 and ${event.seats_available}.`;

  const liveTotal = (isValidRange ? parsedTickets : 0) * Number(event.ticket_price);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidRange || submitting) {
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const booking = await apiRequest(`/api/events/${event.id}/book`, {
        method: "POST",
        body: JSON.stringify({ tickets: parsedTickets }),
      });
      setConfirmedBooking(booking);
      onSuccess?.(booking);
    } catch (err) {
      setError(err.message || "Could not complete your booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      titleId="booking-modal-title"
      eyebrow={event.event_code}
      title={event.name}
      subtitle={`${event.venue} · ${formatDateTime(event.date_time)}`}
      closeLabel="Close booking modal"
      onClose={onClose}
    >
      {confirmedBooking ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-teal-950">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-teal-800" aria-hidden="true" />
              <span>Booking Confirmed!</span>
            </div>
            <p className="mt-2 text-sm">
              Booking Reference <strong>#{confirmedBooking.id}</strong> for{" "}
              <strong>{confirmedBooking.tickets}</strong>{" "}
              {confirmedBooking.tickets === 1 ? "ticket" : "tickets"}.
            </p>
            <p className="mt-1 text-sm">
              Total Locked Price:{" "}
              <strong>{formatPrice(confirmedBooking.total_price)}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-primary">
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-sm">
            <div>
              <span className="block text-xs text-muted">Unit Price</span>
              <span className="font-semibold text-ink">
                {formatPrice(event.ticket_price)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-muted">Availability</span>
              <span className="font-semibold text-ink">
                {event.seats_available} seats available
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="booking-tickets" className="block text-sm font-medium text-ink">
              Number of Tickets
            </label>
            <input
              id="booking-tickets"
              type="number"
              min={1}
              max={event.seats_available}
              step={1}
              value={rawTickets}
              onChange={(e) => {
                setRawTickets(e.target.value);
                setError("");
              }}
              className="input-field"
            />
          </div>

          <FormAlert message={validationError || error} />

          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
            <span className="text-sm font-medium text-muted">Total Amount</span>
            <span data-testid="booking-total" className="text-2xl font-bold text-ink">
              {formatPrice(liveTotal)}
            </span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValidRange || submitting}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "Booking..." : "Confirm Booking"}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
