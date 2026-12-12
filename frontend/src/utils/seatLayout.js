export const SEATS_PER_ROW = 10;

export function rowLabel(rowIndex) {
  let label = "";
  let index = rowIndex;
  while (true) {
    const remainder = index % 26;
    label = String.fromCharCode(65 + remainder) + label;
    index = Math.floor(index / 26);
    if (index === 0) break;
    index -= 1;
  }
  return label;
}

export function generateSeatRows(totalSeats, seatsPerRow = SEATS_PER_ROW) {
  const safeTotal = Math.max(0, Number(totalSeats) || 0);
  const rows = [];
  for (let start = 0; start < safeTotal; start += seatsPerRow) {
    const label = rowLabel(Math.floor(start / seatsPerRow));
    const count = Math.min(seatsPerRow, safeTotal - start);
    const seats = Array.from({ length: count }, (_, idx) => `${label}${idx + 1}`);
    rows.push({ rowLabel: label, seats });
  }
  return rows;
}

export function isMovieCategory(category) {
  return String(category || "").trim().toLowerCase() === "movies";
}

export function getTotalSeats(event) {
  const total = event?.total_seats;
  return total !== undefined && total !== null ? Number(total) : Number(event?.seats_available || 0);
}

export function formatCapacitySummary(seatsAvailable, totalSeats) {
  return `${seatsAvailable} / ${totalSeats} seats remaining`;
}

export function sortSeatsByLayout(seats, totalSeats) {
  const ordered = generateSeatRows(totalSeats).flatMap((row) => row.seats);
  const indexMap = new Map(ordered.map((label, idx) => [label, idx]));
  return [...seats].sort(
    (a, b) =>
      (indexMap.get(a) ?? Number.MAX_SAFE_INTEGER) -
      (indexMap.get(b) ?? Number.MAX_SAFE_INTEGER)
  );
}
