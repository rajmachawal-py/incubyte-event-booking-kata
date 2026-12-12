import { CheckCircle2, Minus, Plus, Receipt, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "../api/client";
import { formatDateTime, formatPrice } from "../utils/formatters";
import {
  formatCapacitySummary,
  getTotalSeats,
  isMovieCategory,
  sortSeatsByLayout,
} from "../utils/seatLayout";
import { CategoryBadge } from "./CategoryBadge";
import { CinemaSeatMap } from "./CinemaSeatMap";
import { FormAlert } from "./FormAlert";
import { Modal } from "./Modal";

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

  const stepQuantity = (delta) => {
    const base = Number.isInteger(parsedTickets) ? parsedTickets : 1;
    const next = Math.min(seatsAvailable, Math.max(1, base + delta));
    setRawTickets(String(next));
    setError("");
  };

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
        <div className="animate-fade-slide-up space-y-5">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 text-emerald-950">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <span>Booking Confirmed!</span>
            </div>

            <dl className="mt-4 space-y-2 border-t border-emerald-200/70 pt-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-emerald-900/80">Booking Reference</dt>
                <dd className="font-mono font-bold">#{confirmedBooking.id}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-emerald-900/80">Tickets</dt>
                <dd className="font-semibold tabular-nums">
                  {confirmedBooking.tickets}{" "}
                  {confirmedBooking.tickets === 1 ? "ticket" : "tickets"}
                </dd>
              </div>
              {Array.isArray(confirmedBooking.booked_seats) &&
                confirmedBooking.booked_seats.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-emerald-900/80">Seats</dt>
                    <dd className="font-mono font-semibold">
                      {confirmedBooking.booked_seats.join(", ")}
                    </dd>
                  </div>
                )}
              <div className="flex items-center justify-between border-t border-emerald-200/70 pt-2">
                <dt className="font-medium text-emerald-900">Total Locked Price</dt>
                <dd className="font-mono text-lg font-bold tabular-nums">
                  {formatPrice(confirmedBooking.total_price)}
                </dd>
              </div>
            </dl>
          </div>
          <button type="button" onClick={onClose} className="btn-primary">
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Event Summary Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm">
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Unit Price
              </span>
              <span className="font-mono font-semibold tabular-nums text-ink">
                {formatPrice(event.ticket_price)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Availability
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatCapacitySummary(seatsAvailable, totalSeats)}
              </span>
            </div>
            <CategoryBadge category={event.category} />
          </div>

          {/* Selection Area */}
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
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
              <label
                htmlFor="booking-tickets"
                className="block text-sm font-medium text-ink"
              >
                Number of Tickets
              </label>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease tickets"
                  disabled={!isWholePositive || parsedTickets <= 1}
                  onClick={() => stepQuantity(-1)}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-ink shadow-sm transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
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
                  className="input-field !mt-0 text-center font-mono font-semibold tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Increase tickets"
                  disabled={isWholePositive && parsedTickets >= seatsAvailable}
                  onClick={() => stepQuantity(1)}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-ink shadow-sm transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <FormAlert message={quantityValidationError || error} />

          {/* Price Breakdown Footer */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3.5">
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Price Breakdown</span>
              </span>
              <p className="font-mono text-xs font-medium tabular-nums text-slate-700">
                {formatPrice(event.ticket_price)} × {ticketCount}
              </p>
            </div>
            <div className="text-right">
              <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Total Amount
              </span>
              <span
                data-testid="booking-total"
                className="font-mono text-2xl font-bold tabular-nums tracking-tight text-ink"
              >
                {formatPrice(liveTotal)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-ink shadow-sm transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValidSelection || submitting}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-brand-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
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
