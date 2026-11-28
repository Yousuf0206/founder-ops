import type { Metadata } from "next";
import Link from "next/link";

import { EFFECTIVE_DATE, LEGAL_CONTACT, PRODUCT_NAME } from "@/lib/legal/entity";

/**
 * The public shell for `/privacy` and `/terms` (006 T-7.1).
 *
 * These are the only two pages in the app that a stranger is meant to reach.
 * Everything under (ops) and (growth) is behind `requireSession()` in its own
 * layout; this group deliberately has no session check, because the reader is
 * usually an app reviewer at Meta, Google, TikTok or X who has no account and
 * never will. `middleware.ts` only refreshes a session cookie, so there is
 * nothing else to opt out of.
 *
 * Indexing is turned back on here. The root layout sets `robots: noindex` for
 * the whole app, which is right for a signed-in console and wrong for a legal
 * page: these two have to be publicly verifiable, and a reviewer who cannot
 * find them by searching sometimes concludes they do not exist.
 */
export const metadata: Metadata = {
  robots: { index: true, follow: true },
};

export default function LegalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-6">
      <header className="flex items-center justify-between border-b border-line py-5">
        <Link href="/" className="text-sm font-semibold tracking-tight">
          {PRODUCT_NAME}
        </Link>
        <nav className="flex gap-4 text-sm text-muted">
          <Link href="/privacy" className="hover:text-ink">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-ink">
            Terms
          </Link>
        </nav>
      </header>

      <main className="flex-1 py-8">{children}</main>

      <footer className="border-t border-line py-6 text-xs text-muted">
        <p>
          {PRODUCT_NAME} — effective {EFFECTIVE_DATE}. Questions about either document go to{" "}
          {LEGAL_CONTACT}.
        </p>
        <p className="mt-2">
          <Link href="/privacy" className="underline">
            Privacy policy
          </Link>
          {" · "}
          <Link href="/terms" className="underline">
            Terms of service
          </Link>
          {" · "}
          <Link href="/login" className="underline">
            Sign in
          </Link>
        </p>
      </footer>
    </div>
  );
}
