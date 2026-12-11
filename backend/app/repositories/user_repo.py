from sqlalchemy.orm import Session

from app.models.user import User, UserRole


class UserRepository:
    """Data-access repository for User persistence."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_email(self, email: str) -> User | None:
        """Fetch a user by normalized email address."""
        return self.db.query(User).filter(User.email == email).first()

    def get_by_id(self, user_id: int) -> User | None:
        """Fetch a user by primary key ID."""
        return self.db.query(User).filter(User.id == user_id).first()

    def create(
        self,
        *,
        name: str,
        email: str,
        password_hash: str,
        role: UserRole = UserRole.USER,
    ) -> User:
        """Persist and return a new User record."""
        user = User(
            name=name,
            email=email,
            password_hash=password_hash,
            role=role,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user
