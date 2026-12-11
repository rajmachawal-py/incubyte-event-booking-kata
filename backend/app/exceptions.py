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
