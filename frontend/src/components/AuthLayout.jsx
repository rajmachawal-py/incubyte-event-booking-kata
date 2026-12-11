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
    <main className="mx-auto flex min-h-[calc(100vh-76px)] max-w-md flex-col justify-center px-4 py-10">
      <section className="rounded-2xl border border-gray-200 bg-surface p-8 shadow-sm">
        <div className="mb-6">
          <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-teal-900">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>

        {error && (
          <div className="mb-5">
            <FormAlert message={error} />
          </div>
        )}

        {children}

        <p className="mt-6 text-center text-sm text-muted">
          {footerText}{" "}
          <Link to={footerLinkTo} className="font-semibold text-teal-800 hover:underline">
            {footerLinkText}
          </Link>
        </p>
      </section>
    </main>
  );
}
