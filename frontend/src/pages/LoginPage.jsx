import { Eye, EyeOff, KeyRound, Shield, UserCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const applyDemoCredentials = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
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
    <AuthLayout
      icon={KeyRound}
      title="Sign in to EventPulse"
      subtitle="Access upcoming events, pick cinema seats, and manage your reservations."
      error={error}
      footerText="New to EventPulse?"
      footerLinkText="Create an account"
      footerLinkTo="/register"
    >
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
            className="input-field"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-ink">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="input-field !mt-0 pr-11"
            />
            <button
              type="button"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide entered characters" : "Show entered characters"}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:text-slate-700"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button type="submit" disabled={submitting} className="btn-primary">
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Quick Demo Access
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => applyDemoCredentials("user@incubyte.co", "User@123")}
            className="flex min-h-[44px] cursor-pointer flex-col items-start rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-left shadow-sm transition-all duration-150 hover:border-teal-300 hover:bg-teal-50/40 active:scale-[0.98]"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <UserCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>Fill Demo User</span>
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-900">
                user
              </span>
            </div>
            <span className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Browse events, pick seats &amp; manage bookings.
            </span>
          </button>

          <button
            type="button"
            onClick={() => applyDemoCredentials("admin@incubyte.co", "Admin@123")}
            className="flex min-h-[44px] cursor-pointer flex-col items-start rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-left shadow-sm transition-all duration-150 hover:border-amber-300 hover:bg-amber-100/70 active:scale-[0.98]"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-950">
                <Shield className="h-4 w-4 text-amber-700" aria-hidden="true" />
                <span>Fill Demo Admin</span>
              </span>
              <span className="rounded-full bg-amber-200/80 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-amber-950">
                admin
              </span>
            </div>
            <span className="mt-1.5 text-[11px] leading-relaxed text-amber-900/80">
              Create events, edit pricing &amp; add seat capacity.
            </span>
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
