from fastapi import APIRouter, Depends, status

from app.api.deps import get_booking_service, get_current_user
from app.models.user import User
from app.schemas.booking import BookingCreateRequest, BookingResponse
from app.services.booking_service import BookingService

router = APIRouter(tags=["bookings"])


@router.post(
    "/api/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets(
    event_id: int,
    payload: BookingCreateRequest,
    current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> BookingResponse:
    """Book tickets for an upcoming event."""
    booking = booking_service.book_tickets(
        user_id=current_user.id,
        event_id=event_id,
        tickets=payload.tickets,
        seat_numbers=payload.seat_numbers,
    )
    return BookingResponse.model_validate(booking)


@router.get("/api/bookings/me", response_model=list[BookingResponse])
def get_my_bookings(
    current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> list[BookingResponse]:
    """List bookings owned by the authenticated user, newest first."""
    bookings = booking_service.list_user_bookings(current_user.id)
    return [BookingResponse.model_validate(booking) for booking in bookings]


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> BookingResponse:
    """Cancel an owned booking before the event starts."""
    booking = booking_service.cancel_booking(
        user_id=current_user.id,
        booking_id=booking_id,
    )
    return BookingResponse.model_validate(booking)
