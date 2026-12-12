import { Ban, Calendar, CheckCircle2, MapPin, Ticket, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiRequest } from "../api/client";
import { FormAlert } from "../components/FormAlert";
import { formatDateTime, formatPrice, isEventUpcoming } from "../utils/formatters";

function isCancellable(booking) {
  return booking.status === "confirmed" && isEventUpcoming(booking.event?.date_time);
}

export function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/api/bookings/me");
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async (bookingId) => {
    setError("");
    setCancellingId(bookingId);
    try {
      const updated = await apiRequest(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
      });
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? updated : item))
      );
      setConfirmingId(null);
    } catch (err) {
      setError(err.message || "Unable to cancel booking.");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">My Bookings</h1>
          <p className="mt-1 text-sm text-muted">
            Review your reservations, locked ticket totals, and cancellation status.
          </p>
        </div>
        {!loading && !error && (
          <span className="rounded-full border border-gray-200 bg-surface px-3.5 py-1 text-xs font-semibold text-muted">
            {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
          </span>
        )}
      </div>

      <FormAlert message={error} />

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-gray-200 bg-surface p-6"
            />
          ))}
        </div>
      ) : bookings.length === 0 && !error ? (
        <section className="rounded-2xl border border-dashed border-gray-300 bg-surface p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-muted" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-ink">No bookings yet</h2>
          <p className="mt-1 text-sm text-muted">
            Explore upcoming events to reserve your first tickets.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            Browse Events
          </Link>
        </section>
      ) : (
        <section aria-label="User bookings" className="space-y-4">
          {bookings.map((booking) => {
            const canCancel = isCancellable(booking);
            const isConfirmed = booking.status === "confirmed";
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-2xl border border-gray-200 bg-surface p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-gray-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-gray-800">
                        {booking.event?.event_code}
                      </span>
                      <span
                        className={
                          isConfirmed
                            ? "inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-900"
                            : "inline-flex items-center gap-1 rounded-full border border-gray-300 bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700"
                        }
                      >
                        {isConfirmed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isConfirmed ? "Confirmed" : "Cancelled"}</span>
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-ink">{booking.event?.name}</h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-teal-800" aria-hidden="true" />
                        <span>{booking.event?.venue}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-teal-800" aria-hidden="true" />
                        <span>Event: {formatDateTime(booking.event?.date_time)}</span>
                      </span>
                    </div>

                    <p className="text-xs text-muted">
                      Booking #{booking.id} · Booked on {formatDateTime(booking.booked_at)}
                    </p>

                    {Array.isArray(booking.booked_seats) && booking.booked_seats.length > 0 && (
                      <p className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-900">
                        Seats: {booking.booked_seats.join(", ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-3">
                    <div className="text-right">
                      <span className="block text-xs font-medium uppercase tracking-wide text-muted">
                        {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
                      </span>
                      <span className="text-2xl font-bold text-ink">
                        {formatPrice(booking.total_price)}
                      </span>
                    </div>

                    {canCancel &&
                      (isConfirming ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => handleConfirmCancel(booking.id)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            <span>
                              {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => setConfirmingId(null)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-ink hover:bg-gray-50"
                          >
                            Keep Booking
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(booking.id)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-900 transition-colors duration-150 hover:bg-rose-100"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Cancel Booking</span>
                        </button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
