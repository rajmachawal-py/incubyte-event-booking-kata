class DomainError(Exception):
    """Base exception for application domain rule violations."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        self.message = message
        self.status_code = status_code
        super().__init__(message)


class DuplicateEmailError(DomainError):
    """Raised when attempting to register with an email that already exists."""

    def __init__(self, message: str = "Email is already registered.") -> None:
        super().__init__(message=message, status_code=409)


class InvalidCredentialsError(DomainError):
    """Raised when login credentials do not match any active user."""

    def __init__(self, message: str = "Invalid email or password.") -> None:
        super().__init__(message=message, status_code=401)


class AuthenticationError(DomainError):
    """Raised when authentication token is missing, invalid, or expired."""

    def __init__(self, message: str = "Could not validate credentials.") -> None:
        super().__init__(message=message, status_code=401)


class AuthorizationError(DomainError):
    """Raised when an authenticated user lacks required permissions."""

    def __init__(self, message: str = "Admin privileges required.") -> None:
        super().__init__(message=message, status_code=403)


class DuplicateEventCodeError(DomainError):
    """Raised when creating or updating an event with an existing event_code."""

    def __init__(self, event_code: str) -> None:
        super().__init__(
            message=f"Event with code '{event_code}' already exists.",
            status_code=409,
        )


class EventNotFoundError(DomainError):
    """Raised when a requested event does not exist."""

    def __init__(self, event_id: int) -> None:
        super().__init__(
            message=f"Event with id {event_id} was not found.",
            status_code=404,
        )


class InvalidTicketCountError(DomainError):
    """Raised when requested tickets or seats count is not a positive whole number."""

    def __init__(self, message: str = "Ticket count must be a whole number >= 1.") -> None:
        super().__init__(message=message, status_code=400)


class InsufficientSeatsError(DomainError):
    """Raised when requested tickets exceed available seats."""

    def __init__(self, available: int) -> None:
        super().__init__(
            message=f"Insufficient seats available. Only {available} seat(s) remaining.",
            status_code=400,
        )


class PastEventBookingError(DomainError):
    """Raised when attempting to book an event that has already started or passed."""

    def __init__(self) -> None:
        super().__init__(
            message="Cannot book tickets for an event that has already started.",
            status_code=400,
        )


class BookingNotFoundError(DomainError):
    """Raised when a requested booking does not exist."""

    def __init__(self, booking_id: int) -> None:
        super().__init__(
            message=f"Booking with id {booking_id} was not found.",
            status_code=404,
        )


class UnauthorizedBookingActionError(DomainError):
    """Raised when a user tries to modify another user's booking."""

    def __init__(self) -> None:
        super().__init__(
            message="You are not authorized to modify this booking.",
            status_code=403,
        )


class BookingAlreadyCancelledError(DomainError):
    """Raised when attempting to cancel an already cancelled booking."""

    def __init__(self) -> None:
        super().__init__(
            message="Booking is already cancelled.",
            status_code=400,
        )


class CancellationWindowClosedError(DomainError):
    """Raised when attempting to cancel a booking after the event has started."""

    def __init__(self) -> None:
        super().__init__(
            message="Cannot cancel a booking after the event has started.",
            status_code=400,
        )


class SeatSelectionError(DomainError):
    """Raised when selected seat labels are invalid, duplicated, or mismatched."""

    def __init__(self, message: str = "Invalid seat selection.") -> None:
        super().__init__(message=message, status_code=400)


class SeatAlreadyBookedError(DomainError):
    """Raised when one or more requested seats are already reserved."""

    def __init__(self, seats: list[str]) -> None:
        joined = ", ".join(seats)
        super().__init__(
            message=f"Seat(s) {joined} already booked. Please choose different seats.",
            status_code=409,
        )
