from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from passlib.context import CryptContext

from app.config import settings
from app.exceptions import (
    AuthenticationError,
    DuplicateEmailError,
    InvalidCredentialsError,
)
from app.models.user import User
from app.repositories.user_repo import UserRepository
from app.schemas.auth import UserLoginRequest, UserRegisterRequest

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def normalize_email(email: str) -> str:
    """Normalize email addresses consistently for storage and lookup."""
    return email.strip().lower()


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    return pwd_context.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    return pwd_context.verify(plain_password, password_hash)


def create_access_token(user: User) -> str:
    """Generate a signed JWT containing user identity and role claims."""
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    payload = {
        "sub": str(user.id),
        "role": user.role.value,
        "exp": expires_at,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token."""
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
    except jwt.PyJWTError as exc:
        raise AuthenticationError("Invalid or expired authentication token.") from exc


def extract_user_id_from_token(token: str) -> int:
    """Decode a JWT access token and return the authenticated user's integer ID."""
    payload = decode_access_token(token)
    raw_sub = payload.get("sub")
    try:
        return int(raw_sub)
    except (TypeError, ValueError) as exc:
        raise AuthenticationError("Invalid token subject.") from exc


class AuthService:
    """Business logic for user registration and authentication."""

    def __init__(self, user_repo: UserRepository) -> None:
        self.user_repo = user_repo

    def register(self, payload: UserRegisterRequest) -> User:
        """Register a new user after ensuring email uniqueness."""
        email = normalize_email(payload.email)
        if self.user_repo.get_by_email(email) is not None:
            raise DuplicateEmailError()

        return self.user_repo.create(
            name=payload.name.strip(),
            email=email,
            password_hash=hash_password(payload.password),
            role=payload.role,
        )

    def login(self, payload: UserLoginRequest) -> tuple[str, User]:
        """Authenticate a user and return a signed JWT along with the user."""
        email = normalize_email(payload.email)
        user = self.user_repo.get_by_email(email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise InvalidCredentialsError()

        token = create_access_token(user)
        return token, user
