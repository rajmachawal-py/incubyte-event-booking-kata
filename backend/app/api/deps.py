from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.exceptions import AuthenticationError, AuthorizationError
from app.models.user import User, UserRole
from app.repositories.booking_repo import BookingRepository
from app.repositories.event_repo import EventRepository
from app.repositories.user_repo import UserRepository
from app.services.auth_service import extract_user_id_from_token
from app.services.booking_service import BookingService

bearer_scheme = HTTPBearer(auto_error=False)


def get_user_repository(db: Session = Depends(get_db)) -> UserRepository:
    """Provide a UserRepository bound to the current request's database session."""
    return UserRepository(db)


def get_event_repository(db: Session = Depends(get_db)) -> EventRepository:
    """Provide an EventRepository bound to the current request's database session."""
    return EventRepository(db)


def get_booking_repository(db: Session = Depends(get_db)) -> BookingRepository:
    """Provide a BookingRepository bound to the current request's database session."""
    return BookingRepository(db)


def get_booking_service(
    db: Session = Depends(get_db),
    booking_repo: BookingRepository = Depends(get_booking_repository),
    event_repo: EventRepository = Depends(get_event_repository),
) -> BookingService:
    """Build a BookingService wired with transactional repositories."""
    return BookingService(db=db, booking_repo=booking_repo, event_repo=event_repo)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    user_repo: UserRepository = Depends(get_user_repository),
) -> User:
    """Resolve and validate the currently authenticated user from a Bearer JWT."""
    if credentials is None or not credentials.credentials:
        raise AuthenticationError("Authentication credentials were not provided.")

    user_id = extract_user_id_from_token(credentials.credentials)
    user = user_repo.get_by_id(user_id)
    if user is None:
        raise AuthenticationError("Authenticated user no longer exists.")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Ensure the authenticated user has the admin role."""
    if current_user.role != UserRole.ADMIN:
        raise AuthorizationError("Admin privileges required.")
    return current_user
