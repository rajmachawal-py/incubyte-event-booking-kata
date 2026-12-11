import { KeyRound, Shield, UserCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { AuthLayout } from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      subtitle="Access upcoming events, book tickets, and manage your reservations."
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
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="input-field"
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary">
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
            onClick={() => applyDemoCredentials("user@incubyte.co", "User@123")}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-gray-100"
          >
            <UserCheck className="h-4 w-4 text-teal-800" aria-hidden="true" />
            <span>Fill Demo User</span>
          </button>
          <button
            type="button"
            onClick={() => applyDemoCredentials("admin@incubyte.co", "Admin@123")}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 transition-colors duration-150 hover:bg-amber-100"
          >
            <Shield className="h-4 w-4 text-amber-800" aria-hidden="true" />
            <span>Fill Demo Admin</span>
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
