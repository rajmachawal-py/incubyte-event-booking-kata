import { CheckCircle2, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { formatDateTime, formatPrice } from "../utils/formatters";
import {
  formatCapacitySummary,
  generateSeatRows,
  getTotalSeats,
  isMovieCategory,
} from "../utils/seatLayout";
import { CinemaSeatMap } from "./CinemaSeatMap";
import { FormAlert } from "./FormAlert";
import { Modal } from "./Modal";

function sortSeatsByLayout(seats, totalSeats) {
  const ordered = generateSeatRows(totalSeats).flatMap((row) => row.seats);
  const indexMap = new Map(ordered.map((label, idx) => [label, idx]));
  return [...seats].sort(
    (a, b) => (indexMap.get(a) ?? Number.MAX_SAFE_INTEGER) - (indexMap.get(b) ?? Number.MAX_SAFE_INTEGER)
  );
}

export function BookingModal({ event, onClose, onSuccess }) {
  const [rawTickets, setRawTickets] = useState("1");
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [seatMap, setSeatMap] = useState(null);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const isMovie = Boolean(event && isMovieCategory(event.category));

  const fetchSeatMap = useCallback(async (eventId, signal) => {
    setLoadingSeats(true);
    try {
      const data = await apiRequest(`/api/events/${eventId}/seats`, { signal });
      setSeatMap(data);
    } catch (err) {
      if (err?.name !== "AbortError") {
        setError(err.message || "Could not load cinema seat map.");
      }
    } finally {
      setLoadingSeats(false);
    }
  }, []);

  useEffect(() => {
    if (!event || !isMovieCategory(event.category)) {
      setSeatMap(null);
      setSelectedSeats([]);
      return undefined;
    }

    const controller = new AbortController();
    setSelectedSeats([]);
    setError("");
    fetchSeatMap(event.id, controller.signal);
    return () => controller.abort();
  }, [event, fetchSeatMap]);

  if (!event) {
    return null;
  }

  const totalSeats = seatMap?.total_seats ?? getTotalSeats(event);
  const seatsAvailable = seatMap?.seats_available ?? event.seats_available;
  const bookedSeats = seatMap?.booked_seats ?? [];

  const parsedTickets = Number(rawTickets);
  const isWholePositive =
    rawTickets.trim() !== "" &&
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1;
  const isValidQuantity = isWholePositive && parsedTickets <= seatsAvailable;

  const isValidSelection = isMovie
    ? !loadingSeats && selectedSeats.length >= 1 && selectedSeats.length <= seatsAvailable
    : isValidQuantity;

  const quantityValidationError =
    !isMovie && !isValidQuantity
      ? `Please enter a whole number between 1 and ${seatsAvailable}.`
      : "";

  const ticketCount = isMovie ? selectedSeats.length : isValidQuantity ? parsedTickets : 0;
  const liveTotal = ticketCount * Number(event.ticket_price);

  const handleToggleSeat = (seatLabel) => {
    setError("");
    setSelectedSeats((prev) => {
      if (prev.includes(seatLabel)) {
        return prev.filter((item) => item !== seatLabel);
      }
      if (prev.length >= seatsAvailable) {
        return prev;
      }
      return sortSeatsByLayout([...prev, seatLabel], totalSeats);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidSelection || submitting) {
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const payload = isMovie
        ? { tickets: selectedSeats.length, seat_numbers: selectedSeats }
        : { tickets: parsedTickets };

      const booking = await apiRequest(`/api/events/${event.id}/book`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setConfirmedBooking(booking);
      onSuccess?.(booking);
    } catch (err) {
      setError(err.message || "Could not complete your booking.");
      if (isMovie) {
        setSelectedSeats([]);
        fetchSeatMap(event.id);
      }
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
      maxWidthClass={isMovie ? "max-w-2xl" : "max-w-lg"}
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
            {Array.isArray(confirmedBooking.booked_seats) &&
              confirmedBooking.booked_seats.length > 0 && (
                <p className="mt-1 text-sm">
                  Seats: <strong>{confirmedBooking.booked_seats.join(", ")}</strong>
                </p>
              )}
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
                {formatCapacitySummary(seatsAvailable, totalSeats)}
              </span>
            </div>
          </div>

          {isMovie ? (
            <CinemaSeatMap
              totalSeats={totalSeats}
              seatsAvailable={seatsAvailable}
              bookedSeats={bookedSeats}
              selectedSeats={selectedSeats}
              loading={loadingSeats}
              onToggleSeat={handleToggleSeat}
            />
          ) : (
            <div>
              <label htmlFor="booking-tickets" className="block text-sm font-medium text-ink">
                Number of Tickets
              </label>
              <input
                id="booking-tickets"
                type="number"
                min={1}
                max={seatsAvailable}
                step={1}
                value={rawTickets}
                onChange={(e) => {
                  setRawTickets(e.target.value);
                  setError("");
                }}
                className="input-field"
              />
            </div>
          )}

          <FormAlert message={quantityValidationError || error} />

          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
            <span className="text-sm font-medium text-muted">
              Total Amount ({ticketCount} {ticketCount === 1 ? "ticket" : "tickets"})
            </span>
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
              disabled={!isValidSelection || submitting}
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
