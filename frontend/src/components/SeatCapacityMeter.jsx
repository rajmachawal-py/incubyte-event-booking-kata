import { AlertTriangle, Users } from "lucide-react";

import { formatCapacitySummary, getEventAvailabilityState } from "../utils/seatLayout";

export function SeatCapacityMeter({
  event,
  ariaLabel = "Seat availability",
  containerClassName = "mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3",
  barHeightClass = "h-1.5",
}) {
  const { hasStarted, isSoldOut, isLowSeats, totalSeats, remainingPct, progressBarClass } =
    getEventAvailabilityState(event);

  return (
    <div className={containerClassName}>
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
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={totalSeats}
        aria-valuenow={event.seats_available}
        className={`${barHeightClass} w-full overflow-hidden rounded-full bg-slate-200/80`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${progressBarClass}`}
          style={{ width: `${remainingPct}%` }}
        />
      </div>
    </div>
  );
}
