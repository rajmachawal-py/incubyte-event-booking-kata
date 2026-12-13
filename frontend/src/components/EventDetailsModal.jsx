import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Receipt,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";

import { getCategoryEventMetadata } from "../utils/eventMetadata";
import { formatDateTime, formatPrice, isEventUpcoming } from "../utils/formatters";
import { formatCapacitySummary, getTotalSeats, isMovieCategory } from "../utils/seatLayout";
import { CategoryBadge } from "./CategoryBadge";
import { Modal } from "./Modal";

export function EventDetailsModal({ event, onClose, onBook }) {
  if (!event) {
    return null;
  }

  const hasStarted = !isEventUpcoming(event.date_time);
  const isSoldOut = event.seats_available === 0;
  const isLowSeats = !hasStarted && event.seats_available >= 1 && event.seats_available <= 5;
  const isDisabled = hasStarted || isSoldOut;
  const isMovie = isMovieCategory(event.category);
  const totalSeats = getTotalSeats(event);
  const remainingPct =
    totalSeats > 0 ? Math.min(100, Math.round((event.seats_available / totalSeats) * 100)) : 0;
  const meta = getCategoryEventMetadata(event.category);

  let ctaLabel = isMovie ? "Select Seats & Book" : "Book Tickets";
  if (hasStarted) {
    ctaLabel = "Event Started";
  } else if (isSoldOut) {
    ctaLabel = "Sold Out";
  }

  let progressBarClass = "bg-emerald-600";
  if (isSoldOut) {
    progressBarClass = "bg-rose-500";
  } else if (isLowSeats) {
    progressBarClass = "bg-amber-500";
  }

  return (
    <Modal
      titleId="event-details-modal-title"
      eyebrow={event.event_code}
      title={event.name}
      subtitle={`${event.venue} · ${formatDateTime(event.date_time)}`}
      closeLabel="Close event details"
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Category Header Strip */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/70">
          <div aria-hidden="true" className={`h-1.5 w-full bg-gradient-to-r ${meta.topBarClass}`} />
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CategoryBadge category={event.category} />
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Clock className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                <span>{meta.doorsOpen} · {meta.duration}</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-700">{meta.description}</p>
          </div>
        </div>

        {/* Venue & Schedule Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Date &amp; Time</span>
            </span>
            <p className="mt-1.5 text-sm font-semibold text-ink">
              {formatDateTime(event.date_time)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Venue Location</span>
            </span>
            <p className="mt-1.5 text-sm font-semibold text-ink">{event.venue}</p>
          </div>
        </div>

        {/* Live Seat Capacity */}
        <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
              <Users className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>{formatCapacitySummary(event.seats_available, totalSeats)}</span>
            </span>

            {isLowSeats && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Only {event.seats_available} left</span>
              </span>
            )}

            {!hasStarted && isSoldOut && (
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                Sold Out
              </span>
            )}
          </div>

          <div
            role="progressbar"
            aria-label="Detailed seat availability"
            aria-valuemin={0}
            aria-valuemax={totalSeats}
            aria-valuenow={event.seats_available}
            className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out ${progressBarClass}`}
              style={{ width: `${remainingPct}%` }}
            />
          </div>
        </div>

        {/* Experience Highlights */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            What&apos;s Included
          </h3>
          <ul className="mt-2.5 space-y-2">
            {meta.highlights.map((highlight) => (
              <li key={highlight} className="flex items-start gap-2 text-sm text-slate-700">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>{highlight}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Transparent Pricing Breakdown */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3.5">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Receipt className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Locked Ticket Pricing</span>
            </span>
            <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>$0.00 platform fee · Free cancellation before start</span>
            </p>
          </div>
          <div className="text-right">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Per Ticket
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums text-ink">
              {formatPrice(event.ticket_price)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-ink shadow-sm transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBook?.(event)}
            className={
              isDisabled
                ? "inline-flex min-h-[44px] flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400"
                : "inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-brand-hover active:scale-[0.98]"
            }
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{ctaLabel}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
