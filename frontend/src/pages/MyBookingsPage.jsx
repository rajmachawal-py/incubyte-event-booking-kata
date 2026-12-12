import { Ban, Calendar, CheckCircle2, MapPin, Ticket, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiRequest } from "../api/client";
import { CategoryBadge } from "../components/CategoryBadge";
import { FormAlert } from "../components/FormAlert";
import { formatDateTime, formatPrice, isEventUpcoming } from "../utils/formatters";

function isCancellable(booking) {
  return booking.status === "confirmed" && isEventUpcoming(booking.event?.date_time);
}

function BookingCard({
  booking,
  confirmingId,
  cancellingId,
  onStartCancel,
  onAbortCancel,
  onConfirmCancel,
  animationDelayMs,
}) {
  const canCancel = isCancellable(booking);
  const isConfirmed = booking.status === "confirmed";
  const isPastConfirmed = isConfirmed && !isEventUpcoming(booking.event?.date_time);
  const isConfirming = confirmingId === booking.id;
  const isCancelling = cancellingId === booking.id;

  let statusPill = (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Cancelled</span>
    </span>
  );

  if (isConfirmed && !isPastConfirmed) {
    statusPill = (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  } else if (isPastConfirmed) {
    statusPill = (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Completed</span>
      </span>
    );
  }

  return (
    <article
      style={animationDelayMs ? { animationDelay: `${animationDelayMs}ms` } : undefined}
      className="animate-fade-slide-up rounded-2xl border border-slate-200/80 bg-surface p-6 shadow-sm transition-all duration-200 hover:shadow-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
              {booking.event?.event_code}
            </span>
            {booking.event?.category && <CategoryBadge category={booking.event.category} />}
            {statusPill}
          </div>

          <h3 className="text-xl font-bold tracking-tight text-ink">
            {booking.event?.name}
          </h3>

          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>{booking.event?.venue}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Event: {formatDateTime(booking.event?.date_time)}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <p className="font-mono text-xs text-slate-500">
              Booking #{booking.id} · Booked on {formatDateTime(booking.booked_at)}
            </p>
            {Array.isArray(booking.booked_seats) && booking.booked_seats.length > 0 && (
              <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-900">
                Seats: {booking.booked_seats.join(", ")}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-3">
          <div className="text-right">
            <span className="block text-xs font-medium uppercase tracking-wider text-slate-500">
              {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums text-ink">
              {formatPrice(booking.total_price)}
            </span>
          </div>

          {canCancel &&
            (isConfirming ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => onConfirmCancel(booking.id)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-rose-800 active:scale-[0.98] disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{isCancelling ? "Cancelling..." : "Confirm Cancellation"}</span>
                </button>
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={onAbortCancel}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-ink shadow-sm transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
                >
                  Keep Booking
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onStartCancel(booking.id)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-900 transition-all duration-150 hover:border-rose-300 hover:bg-rose-100 active:scale-[0.98]"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Cancel Booking</span>
              </button>
            ))}
        </div>
      </div>
    </article>
  );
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

  const activeBookings = bookings.filter((b) => isCancellable(b));
  const pastOrCancelledBookings = bookings.filter((b) => !isCancellable(b));

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200/80 bg-surface p-6 shadow-sm">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">My Bookings</h1>
          <p className="mt-1 text-sm text-muted">
            Review active reservations, assigned cinema seats, and locked ticket totals.
          </p>
        </div>
        {!loading && !error && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold tabular-nums text-emerald-900">
              {activeBookings.length} active
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-semibold tabular-nums text-slate-700">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}
            </span>
          </div>
        )}
      </section>

      <FormAlert message={error} />

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="space-y-3 rounded-2xl border border-slate-200/80 bg-surface p-6 shadow-sm"
            >
              <div className="skeleton-shimmer h-5 w-40 rounded-md" />
              <div className="skeleton-shimmer h-6 w-2/3 rounded-lg" />
              <div className="skeleton-shimmer h-4 w-1/2 rounded-md" />
            </div>
          ))}
        </div>
      ) : bookings.length === 0 && !error ? (
        <section className="animate-fade-slide-up rounded-2xl border border-dashed border-slate-300 bg-surface p-12 text-center shadow-sm">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-ink">No bookings yet</h2>
          <p className="mt-1 text-sm text-muted">
            Explore upcoming events to reserve your first tickets.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-brand-hover active:scale-[0.98]"
          >
            Browse Events
          </Link>
        </section>
      ) : (
        <section aria-label="User bookings" className="space-y-8">
          {activeBookings.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active &amp; Confirmed ({activeBookings.length})
              </h2>
              <div className="space-y-4">
                {activeBookings.map((booking, index) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    confirmingId={confirmingId}
                    cancellingId={cancellingId}
                    onStartCancel={setConfirmingId}
                    onAbortCancel={() => setConfirmingId(null)}
                    onConfirmCancel={handleConfirmCancel}
                    animationDelayMs={Math.min(index, 6) * 40}
                  />
                ))}
              </div>
            </div>
          )}

          {pastOrCancelledBookings.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Past &amp; Cancelled ({pastOrCancelledBookings.length})
              </h2>
              <div className="space-y-4">
                {pastOrCancelledBookings.map((booking, index) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    confirmingId={confirmingId}
                    cancellingId={cancellingId}
                    onStartCancel={setConfirmingId}
                    onAbortCancel={() => setConfirmingId(null)}
                    onConfirmCancel={handleConfirmCancel}
                    animationDelayMs={Math.min(index, 6) * 40}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
