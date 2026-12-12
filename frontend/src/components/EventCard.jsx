import { AlertTriangle, Calendar, MapPin, Tag, Ticket, Users } from "lucide-react";

import { formatDateTime, formatPrice, isEventUpcoming } from "../utils/formatters";
import { formatCapacitySummary, getTotalSeats } from "../utils/seatLayout";
import { CategoryBadge } from "./CategoryBadge";

export function EventCard({ event, onBook }) {
  const hasStarted = !isEventUpcoming(event.date_time);
  const isSoldOut = event.seats_available === 0;
  const isLowSeats = !hasStarted && event.seats_available >= 1 && event.seats_available <= 5;
  const isDisabled = hasStarted || isSoldOut;
  const totalSeats = getTotalSeats(event);
  const remainingPct =
    totalSeats > 0 ? Math.min(100, Math.round((event.seats_available / totalSeats) * 100)) : 0;

  let progressBarClass = "bg-teal-600";
  if (isSoldOut) {
    progressBarClass = "bg-rose-500";
  } else if (isLowSeats) {
    progressBarClass = "bg-amber-500";
  }

  let buttonLabel = "Book";
  if (hasStarted) {
    buttonLabel = "Event Started";
  } else if (isSoldOut) {
    buttonLabel = "Sold Out";
  }

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-surface p-6 shadow-sm transition-shadow duration-150 hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2.5 py-1 font-mono text-xs font-semibold text-gray-800">
            <Tag className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <span>{event.event_code}</span>
          </span>
          <CategoryBadge category={event.category} />
        </div>

        <h2 className="text-lg font-bold tracking-tight text-ink">{event.name}</h2>

        <dl className="mt-4 space-y-2 text-sm text-muted">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-teal-800" aria-hidden="true" />
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-teal-800" aria-hidden="true" />
            <dt className="sr-only">Date and Time</dt>
            <dd>{formatDateTime(event.date_time)}</dd>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-teal-800" aria-hidden="true" />
              <dt className="sr-only">Seats Remaining</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span>{formatCapacitySummary(event.seats_available, totalSeats)}</span>
                {isLowSeats && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>Only {event.seats_available} left</span>
                  </span>
                )}
              </dd>
            </div>
            <div
              role="progressbar"
              aria-label="Seat availability"
              aria-valuemin={0}
              aria-valuemax={totalSeats}
              aria-valuenow={event.seats_available}
              className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${progressBarClass}`}
                style={{ width: `${remainingPct}%` }}
              />
            </div>
          </div>
        </dl>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
        <div>
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">
            Ticket Price
          </span>
          <span className="text-xl font-bold text-ink">
            {formatPrice(event.ticket_price)}
          </span>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBook?.(event)}
          className={
            isDisabled
              ? "inline-flex min-h-[44px] cursor-not-allowed items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-500"
              : "inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover"
          }
        >
          <Ticket className="h-4 w-4" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </button>
      </div>
    </article>
  );
}
