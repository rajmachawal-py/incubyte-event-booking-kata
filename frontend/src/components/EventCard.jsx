import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";

import { getCategoryEventMetadata } from "../utils/eventMetadata";
import { formatDateTime, formatPrice, isEventUpcoming } from "../utils/formatters";
import { formatCapacitySummary, getTotalSeats } from "../utils/seatLayout";
import { CategoryBadge } from "./CategoryBadge";

export function EventCard({ event, onBook, onInspect, animationDelayMs = 0 }) {
  const hasStarted = !isEventUpcoming(event.date_time);
  const isSoldOut = event.seats_available === 0;
  const isLowSeats = !hasStarted && event.seats_available >= 1 && event.seats_available <= 5;
  const isDisabled = hasStarted || isSoldOut;
  const totalSeats = getTotalSeats(event);
  const remainingPct =
    totalSeats > 0 ? Math.min(100, Math.round((event.seats_available / totalSeats) * 100)) : 0;
  const meta = getCategoryEventMetadata(event.category);

  let buttonLabel = "Book Tickets";
  if (hasStarted) {
    buttonLabel = "Event Started";
  } else if (isSoldOut) {
    buttonLabel = "Sold Out";
  }

  let progressBarClass = "bg-emerald-600";
  if (isSoldOut) {
    progressBarClass = "bg-rose-500";
  } else if (isLowSeats) {
    progressBarClass = "bg-amber-500";
  }

  const handleCardClick = (e) => {
    if (e.target.closest("[data-card-action='book']")) {
      return;
    }
    onInspect?.(event);
  };

  return (
    <article
      style={animationDelayMs ? { animationDelay: `${animationDelayMs}ms` } : undefined}
      onClick={handleCardClick}
      className={`animate-fade-slide-up group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-surface shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg ${meta.hoverGlowClass}`}
    >
      {/* Category-tinted top accent bar */}
      <div
        aria-hidden="true"
        className={`h-1 w-full bg-gradient-to-r opacity-85 transition-opacity duration-300 group-hover:opacity-100 ${meta.topBarClass}`}
      />

      <div className="flex flex-1 flex-col justify-between p-6 pt-5">
        {/* Zone 1: Top Meta Row */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wide text-slate-700">
              {event.event_code}
            </span>
            <CategoryBadge category={event.category} />
          </div>

          {/* Zone 2: Core Details Block */}
          <div className="mt-4">
            <h2 className="text-lg font-semibold leading-snug tracking-tight text-ink">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect?.(event);
                }}
                className="cursor-pointer text-left transition-colors duration-150 group-hover:text-teal-900 focus:outline-none"
              >
                {event.name}
              </button>
            </h2>

            <dl className="mt-3.5 space-y-2.5 text-sm text-muted">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <dt className="sr-only">Date and Time</dt>
                <dd className="font-medium text-slate-700">{formatDateTime(event.date_time)}</dd>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <dt className="sr-only">Venue</dt>
                <dd>{event.venue}</dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-slate-700">
                  <Users className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                  <span>{formatCapacitySummary(event.seats_available, totalSeats)}</span>
                </span>

                {isLowSeats && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>Only {event.seats_available} left</span>
                  </span>
                )}

                {!hasStarted && isSoldOut && (
                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                    Sold Out
                  </span>
                )}
              </div>

              <div
                role="progressbar"
                aria-label="Seat availability"
                aria-valuemin={0}
                aria-valuemax={totalSeats}
                aria-valuenow={event.seats_available}
                className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ease-out ${progressBarClass}`}
                  style={{ width: `${remainingPct}%` }}
                />
              </div>
            </div>

            {/* Smooth Hover Quick-Info Reveal (zero layout jitter via CSS grid-rows) */}
            <div className="grid grid-rows-[0fr] opacity-0 transition-all duration-300 ease-out group-hover:mt-3 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:mt-3 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100">
              <div className="overflow-hidden">
                <div className="space-y-1.5 rounded-xl border border-slate-200/70 bg-slate-50/90 px-3 py-2.5 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                      <span>{meta.doorsOpen} · {meta.duration}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>Instant e-ticket • Free cancellation before start</span>
                  </div>
                  <div className="flex items-center justify-end gap-1 pt-0.5 text-[11px] font-semibold text-teal-800">
                    <span>Click card for full details</span>
                    <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Zone 3: Footer Action Bar */}
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Price
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-xl font-bold tabular-nums tracking-tight text-ink">
                {formatPrice(event.ticket_price)}
              </span>
              <span className="text-xs text-muted">/ ticket</span>
            </div>
          </div>

          <button
            type="button"
            data-card-action="book"
            disabled={isDisabled}
            onClick={(e) => {
              e.stopPropagation();
              onBook?.(event);
            }}
            className={
              isDisabled
                ? "inline-flex min-h-[44px] cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400"
                : "inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 ease-out hover:bg-brand-hover active:scale-[0.98]"
            }
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            <span>{buttonLabel}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
