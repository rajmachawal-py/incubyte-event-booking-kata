import { CalendarDays, LogOut, ShieldCheck, Ticket, User } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

function navLinkClass({ isActive }) {
  return [
    "relative inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ease-out active:scale-[0.98]",
    isActive
      ? "bg-emerald-50/90 text-teal-900 font-semibold ring-1 ring-inset ring-emerald-200/80 shadow-sm"
      : "text-muted hover:bg-slate-100/80 hover:text-ink",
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
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? "/events" : "/login"}
          className="inline-flex min-h-[44px] items-center gap-2.5 text-lg font-bold tracking-tight text-ink transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-emerald-600 text-white shadow-sm">
            <Ticket className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span>EventPulse</span>
        </Link>

        {isAuthenticated ? (
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1.5">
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
              <div className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50/90 px-3 py-1.5 text-sm shadow-sm">
                <User className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span className="font-medium text-ink">{user.name}</span>
                <span
                  className={
                    isAdmin
                      ? "rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-amber-900"
                      : "rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-emerald-900"
                  }
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-ink shadow-sm transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
              >
                <LogOut className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-brand-hover active:scale-[0.98]"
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
