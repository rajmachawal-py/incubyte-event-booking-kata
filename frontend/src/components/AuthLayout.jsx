import { Link } from "react-router-dom";

import { FormAlert } from "./FormAlert";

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
    <main className="relative flex min-h-[calc(100vh-73px)] items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] opacity-45 [background-size:22px_22px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-emerald-50/60 to-transparent"
      />

      <section className="animate-fade-slide-up relative w-full max-w-md rounded-2xl border border-slate-200/90 bg-surface p-8 shadow-lg shadow-slate-900/5">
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
    </main>
  );
}
