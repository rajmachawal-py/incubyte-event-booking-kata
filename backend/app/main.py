from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.auth import router as auth_router
from app.api.bookings import router as bookings_router
from app.api.events import router as events_router
from app.config import settings
from app.database import init_db
from app.exceptions import DomainError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize persistent database schema on application startup."""
    init_db()
    yield


app = FastAPI(
    title="Event Ticket Booking System API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(DomainError)
async def domain_error_handler(_request: Request, exc: DomainError) -> JSONResponse:
    """Translate domain exceptions into consistent HTTP error responses."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message},
    )


@app.get("/", tags=["health"])
def read_root() -> dict[str, str]:
    """Basic API health and documentation discovery endpoint."""
    return {
        "status": "ok",
        "service": "Event Ticket Booking System API",
        "docs": "/docs",
    }


app.include_router(auth_router)
app.include_router(events_router)
app.include_router(bookings_router)
