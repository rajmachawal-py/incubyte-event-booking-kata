import { AlertCircle, KeyRound, Shield, UserCheck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fillDemoUser = () => {
    setEmail("user@incubyte.co");
    setPassword("User@123");
    setError("");
  };

  const fillDemoAdmin = () => {
    setEmail("admin@incubyte.co");
    setPassword("Admin@123");
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/events");
    } catch (err) {
      setError(err.message || "Unable to sign in. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-76px)] max-w-md flex-col justify-center px-4 py-10">
      <section className="rounded-2xl border border-gray-200 bg-surface p-8 shadow-sm">
        <div className="mb-6">
          <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-teal-900">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Sign in to EventPulse
          </h1>
          <p className="mt-1 text-sm text-muted">
            Access upcoming events, book tickets, and manage your reservations.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-ink placeholder:text-gray-400 focus:border-teal-700"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-ink">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-ink placeholder:text-gray-400 focus:border-teal-700"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 border-t border-gray-200 pt-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Quick Demo Access
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={fillDemoUser}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-gray-100"
            >
              <UserCheck className="h-4 w-4 text-teal-800" aria-hidden="true" />
              <span>Fill Demo User</span>
            </button>
            <button
              type="button"
              onClick={fillDemoAdmin}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 transition-colors duration-150 hover:bg-amber-100"
            >
              <Shield className="h-4 w-4 text-amber-800" aria-hidden="true" />
              <span>Fill Demo Admin</span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-muted">
          New to EventPulse?{" "}
          <Link to="/register" className="font-semibold text-teal-800 hover:underline">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
