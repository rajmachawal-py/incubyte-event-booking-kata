import { CalendarDays, LogOut, ShieldCheck, Ticket, User } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

function navLinkClass({ isActive }) {
  return [
    "inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150",
    isActive
      ? "bg-brand-soft text-teal-900"
      : "text-muted hover:bg-gray-100 hover:text-ink",
  ].join(" ");
}

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? "/events" : "/login"}
          className="inline-flex min-h-[44px] items-center gap-2.5 text-lg font-bold tracking-tight text-ink"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>EventPulse</span>
        </Link>

        {isAuthenticated ? (
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-2">
            <NavLink to="/events" className={navLinkClass}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>Events</span>
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              <Ticket className="h-4 w-4" aria-hidden="true" />
              <span>My Bookings</span>
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Admin Panel</span>
              </NavLink>
            )}
          </nav>
        ) : null}

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm">
                <User className="h-4 w-4 text-muted" aria-hidden="true" />
                <span className="font-medium text-ink">{user.name}</span>
                <span
                  className={
                    isAdmin
                      ? "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900"
                      : "rounded-full bg-teal-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-teal-900"
                  }
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:bg-gray-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg px-3.5 py-2 text-sm font-medium text-ink hover:bg-gray-100"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
