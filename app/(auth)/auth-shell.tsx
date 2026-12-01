import Link from "next/link";
import type { ReactNode } from "react";

import { Mark, cardClass } from "@/app/ui";

/**
 * The shell every signed-out screen sits in (login, forgot-password,
 * reset-password, invite, onboarding).
 *
 * Before this, each of those pages was a bare column of left-aligned text on a
 * flat background: no surface, no border, nothing that said "this is a product".
 * The form had no container, so the only bordered thing on the page was the
 * Google button, which read as the panel. A visitor's first impression of the
 * app — and a platform reviewer's only impression, since this is the one screen
 * reachable without an account — was of something unfinished.
 *
 * What stays here is only what is specific to being signed out: the centred
 * single-column layout, the mark above the card, and the legal footer. The card
 * surface, the field, the error panel and the input treatment moved to
 * `app/ui.tsx`, because they were the whole design system and no screen outside
 * this route group could reach them. They are re-exported below so the five
 * importing screens did not have to change.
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

/**
 * The card itself: the surface the form lives on.
 *
 * Its own `h1`, because a signed-out screen has no page header above it — the
 * card title *is* the page title. Elsewhere in the app that role belongs to
 * `PageHeader` and a `Card` carries an `h2`.
 */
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
    <div className={cardClass}>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <div className="mt-1.5 text-sm text-muted">{subtitle}</div>}
      {children}
    </div>
  );
}

/*
 * Re-exported from the shared vocabulary. These were defined here, which is why
 * the rest of the app went without them; `app/ui.tsx` owns them now.
 */
export { Field, FormError, inputClass } from "@/app/ui";
