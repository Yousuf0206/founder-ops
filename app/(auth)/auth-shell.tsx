import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The shell every signed-out screen sits in (login, forgot-password,
 * reset-password).
 *
 * Before this, each of those pages was a bare column of left-aligned text on a
 * flat background: no surface, no border, nothing that said "this is a product".
 * The form had no container, so the only bordered thing on the page was the
 * Google button, which read as the panel. A visitor's first impression of the
 * app — and a platform reviewer's only impression, since this is the one screen
 * reachable without an account — was of something unfinished.
 *
 * `min-h-dvh` rather than `min-h-screen`: `vh` on mobile is the viewport
 * *without* browser chrome, so a centred column measured against it is pushed
 * under the address bar. `py-10` with `justify-center` so that when the content
 * is taller than the viewport it scrolls from the top instead of having its
 * head clipped, which is what centring an overflowing flex child does.
 */
export function AuthShell({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className={`w-full ${wide ? "max-w-md" : "max-w-[25rem]"}`}>
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <Mark />
          <span className="text-base font-semibold tracking-tight">Lumo Grow</span>
        </div>

        {children}

        {/*
          Both legal documents have to be reachable from here. Meta, Google,
          TikTok and X each check that the URLs they were given can actually be
          found by a person who lands on the product, and a reviewer with no
          account sees this screen and nothing else.
        */}
        <p className="mt-6 text-center text-xs text-muted">
          By continuing you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-fg">
            terms of service
          </Link>{" "}
          and the{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-fg">
            privacy policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

/** The card itself: the surface the form lives on. */
export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.12)] sm:p-7">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <div className="mt-1.5 text-sm text-muted">{subtitle}</div>}
      {children}
    </div>
  );
}

/**
 * One error presentation for every auth screen.
 *
 * It was `text-red-600` loose text, sitting above the Google button — far from
 * the fields it was about, and easy to read as body copy. A tinted panel with a
 * border reads as a thing that went wrong, and `role="alert"` announces it.
 */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-5 rounded-lg border border-danger-line bg-danger-soft px-3 py-2.5 text-sm text-danger"
    >
      {message}
    </p>
  );
}

/**
 * A label bound to its own control, with the label-to-input gap deliberately
 * smaller than the gap between fields. With one uniform gap — which is what the
 * forms used — "Password" sat exactly as close to the email input above it as
 * to its own, so the eye grouped it with the wrong control.
 */
export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label className="text-sm font-medium" htmlFor={htmlFor}>
          {label}
        </label>
        {hint}
      </div>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm placeholder:text-muted/70 focus:border-accent";

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" role="img" aria-label="Lumo Grow">
      <rect width="32" height="32" rx="8" fill="#2b5cd9" />
      <path
        d="M11 8v13h10"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
