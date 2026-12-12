import { generateSeatRows } from "../utils/seatLayout";

const SEAT_BUTTON_BASE =
  "inline-flex h-9 w-10 items-center justify-center rounded-md border text-xs font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-teal-500";

function getSeatButtonState(seatLabel, bookedSet, selectedSet, maxReached) {
  if (bookedSet.has(seatLabel)) {
    return {
      status: "Booked",
      disabled: true,
      title: "Booked",
      className: `${SEAT_BUTTON_BASE} cursor-not-allowed border-gray-300 bg-gray-200 text-gray-400 line-through`,
    };
  }
  if (selectedSet.has(seatLabel)) {
    return {
      status: "Selected",
      disabled: false,
      title: `${seatLabel} (Selected)`,
      className: `${SEAT_BUTTON_BASE} cursor-pointer border-emerald-700 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700`,
    };
  }
  if (maxReached) {
    return {
      status: "Available",
      disabled: true,
      title: "Maximum available seats selected",
      className: `${SEAT_BUTTON_BASE} cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400`,
    };
  }
  return {
    status: "Available",
    disabled: false,
    title: `${seatLabel} (Available)`,
    className: `${SEAT_BUTTON_BASE} cursor-pointer border-slate-300 bg-white text-slate-800 hover:border-teal-600 hover:bg-teal-50`,
  };
}

export function CinemaSeatMap({
  totalSeats,
  seatsAvailable,
  bookedSeats,
  selectedSeats,
  loading,
  onToggleSeat,
}) {
  const rows = generateSeatRows(totalSeats);
  const bookedSet = new Set(bookedSeats);
  const selectedSet = new Set(selectedSeats);
  const maxReached = selectedSeats.length >= seatsAvailable;

  if (loading) {
    return (
      <div
        aria-busy="true"
        className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-muted"
      >
        Loading cinema seat map...
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-slate-50/70 p-4">
      {/* Curved screen indicator */}
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto h-3 w-4/5 rounded-t-full border-t-4 border-teal-700/80 bg-gradient-to-b from-teal-100/70 to-transparent" />
        <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-teal-900">
          SCREEN
        </span>
      </div>

      {/* Seat Grid */}
      <div className="max-h-64 space-y-2 overflow-x-auto overflow-y-auto py-1">
        {rows.map((row) => (
          <div key={row.rowLabel} className="flex items-center justify-center gap-1.5">
            <span className="w-5 shrink-0 text-right font-mono text-xs font-bold text-muted">
              {row.rowLabel}
            </span>
            <div className="flex items-center gap-1.5">
              {row.seats.map((seat, idx) => {
                const state = getSeatButtonState(
                  seat,
                  bookedSet,
                  selectedSet,
                  maxReached
                );
                const isSelected = selectedSet.has(seat);
                const aisleClass = idx === 5 && row.seats.length > 5 ? "ml-3" : "";

                return (
                  <button
                    key={seat}
                    type="button"
                    disabled={state.disabled}
                    aria-pressed={isSelected}
                    aria-label={`Seat ${seat} (${state.status})`}
                    title={state.title}
                    onClick={() => onToggleSeat(seat)}
                    className={`${state.className} ${aisleClass}`}
                  >
                    {seat}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 border-t border-gray-200 pt-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 rounded border border-slate-300 bg-white"
          />
          <span>Available</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 rounded border border-emerald-700 bg-emerald-600"
          />
          <span>Selected</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 rounded border border-gray-300 bg-gray-200"
          />
          <span>Booked</span>
        </span>
      </div>

      {/* Selected seats summary */}
      <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">
        {selectedSeats.length > 0 ? (
          <p className="font-semibold text-emerald-800">
            Selected: {selectedSeats.join(", ")}
          </p>
        ) : (
          <p className="text-muted">Click available seats above to pick your seats.</p>
        )}
      </div>
    </div>
  );
}
