from app.exceptions import SeatSelectionError

SEATS_PER_ROW = 10


def row_label(row_index: int) -> str:
    """Convert a zero-based row index to a cinema row label (A..Z, AA..ZZ)."""
    label = ""
    index = row_index
    while True:
        index, remainder = divmod(index, 26)
        label = chr(ord("A") + remainder) + label
        if index == 0:
            break
        index -= 1
    return label


def generate_seat_labels(
    total_seats: int,
    seats_per_row: int = SEATS_PER_ROW,
) -> list[str]:
    """Generate deterministic row-column seat labels for a given capacity."""
    labels: list[str] = []
    for idx in range(max(0, total_seats)):
        row_idx, col_idx = divmod(idx, seats_per_row)
        labels.append(f"{row_label(row_idx)}{col_idx + 1}")
    return labels


def normalize_and_validate_seat_selection(
    seat_numbers: list[str],
    *,
    tickets: int,
    total_seats: int,
) -> list[str]:
    """Normalize seat labels and enforce count, uniqueness, and layout bounds."""
    if len(seat_numbers) != tickets:
        raise SeatSelectionError(
            f"seat_numbers count ({len(seat_numbers)}) must match tickets ({tickets})."
        )

    valid_seats = set(generate_seat_labels(total_seats))
    normalized: list[str] = []
    seen: set[str] = set()

    for raw in seat_numbers:
        cleaned = raw.strip().upper()
        if not cleaned or cleaned not in valid_seats:
            raise SeatSelectionError(f"Seat '{raw}' is not valid for this event layout.")
        if cleaned in seen:
            raise SeatSelectionError(f"Duplicate seat '{cleaned}' in selection.")
        seen.add(cleaned)
        normalized.append(cleaned)

    return normalized
