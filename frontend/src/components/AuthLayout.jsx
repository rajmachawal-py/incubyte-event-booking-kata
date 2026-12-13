import { Activity, Armchair, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { BrandLogo } from "./BrandLogo";
import { FormAlert } from "./FormAlert";

const SHOWCASE_HIGHLIGHTS = [
  {
    Icon: Armchair,
    title: "Interactive Cinema Seat Selection",
    description: "Pick exact rows and seats visually with real-time availability locks.",
  },
  {
    Icon: ShieldCheck,
    title: "Instant Price-Locked Confirmations",
    description: "Booking totals lock at purchase time with free pre-event cancellation.",
  },
  {
    Icon: Activity,
    title: "Real-Time Seat Availability",
    description: "Atomic seat inventory prevents overselling across concurrent checkouts.",
  },
];

export function AuthLayout({
  icon: Icon,
  title,
  subtitle,
  error,
  footerText,
  footerLinkText,
  footerLinkTo,
  children,
}) {
  return (
    <main className="relative flex min-h-[calc(100vh-73px)] items-center justify-center overflow-hidden px-4 py-10 sm:px-6 lg:px-8">
      {/* Subtle architectural dot-grid canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] opacity-50 [background-size:22px_22px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-emerald-50/70 to-transparent"
      />

      <div className="animate-fade-slide-up relative grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-surface shadow-xl shadow-slate-900/5 lg:grid-cols-12">
        {/* Left Brand Showcase Panel */}
        <aside
          aria-label="EventPulse platform overview"
          className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-9 text-white lg:col-span-5 lg:flex"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.22),transparent_58%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.06)_1px,transparent_1px)] [background-size:32px_32px]"
          />

          <div className="relative flex items-center justify-between gap-3">
            <BrandLogo variant="light" size="lg" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Box Office Live</span>
            </span>
          </div>

          <div className="relative my-10 space-y-6">
            <div className="space-y-2.5">
              <h2 className="text-2xl font-bold leading-snug tracking-tight text-white">
                Curated live events, reserved in seconds.
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                From IMAX premieres and stadium finals to intimate theatre nights — backed by atomic seat reservations.
              </p>
            </div>

            <ul className="space-y-4 pt-2">
              {SHOWCASE_HIGHLIGHTS.map(({ Icon: FeatureIcon, title: itemTitle, description }) => (
                <li key={itemTitle} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-500/10 text-emerald-300">
                    <FeatureIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{itemTitle}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative border-t border-slate-800/80 pt-4 font-mono text-[11px] text-slate-400">
            JWT RBAC • Concurrent Row-Lock Safety • Instant E-Tickets
          </div>
        </aside>

        {/* Right Form Panel */}
        <section className="bg-surface p-7 sm:p-10 lg:col-span-7">
          <div className="mb-6 lg:hidden">
            <BrandLogo variant="dark" size="sm" />
          </div>

          <div className="mb-6">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-teal-800 shadow-sm">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{subtitle}</p>
          </div>

          {error && (
            <div className="mb-5">
              <FormAlert message={error} />
            </div>
          )}

          {children}

          <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-muted">
            {footerText}{" "}
            <Link
              to={footerLinkTo}
              className="font-semibold text-teal-800 transition-colors hover:text-teal-950 hover:underline"
            >
              {footerLinkText}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
