import Link from "next/link";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/server";
import { Wordmark } from "@/app/ui";

import { GrowthNav } from "./growth-nav";

/**
 * The Growth Instant shell (T-A1, T-D4).
 *
 * The navigation contract is implemented here and nowhere else. 6.0.0-subtraction
 * cut it from five entries to two (constitution R2, SC-04):
 *
 *   Auth .................. pre-app gate, not a destination
 *   Start · Results ....... the only two primary destinations
 *   Write my posts ........ an action on Results, not a screen
 *   Publish / Next ........ reachable, never primary (R7: Copy is the win)
 *   Advanced .............. buried in the footer, never co-equal
 *
 * A third entry in NAV breaks SC-04. Hurdles and Pack were two of the five, and
 * they are now the two in-page tabs of Results — the work is one thing, so it is
 * one screen. Publish stayed a route because an existing user mid-approval must
 * not lose it, but it is no longer somewhere a first run is pushed towards, and
 * nothing on the simple path requires it.
 *
 * Unlike the (ops) shell, a signed-in user with no membership is NOT sent to
 * /onboarding: UX Principle 4 forbids a setup form before a first result, and
 * the workspace is created silently when they submit a URL (FR-GI-S-003).
 *
 * Sign-out lives here, and that is a fix rather than a flourish. The two
 * destinations above are the whole product for a founder who never opens
 * Advanced, and until now neither of them — nor this shell — offered any way to
 * leave the account. The only sign-out in the app was in the ops header, behind
 * a footer link captioned "Advanced", so the simple path was a path you could
 * not get out of. It is a plain form post, the same one the ops shell uses, so
 * there is one implementation of ending a session.
 */

export default async function GrowthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The pre-app gate. Sign-in precedes Start (spec Decision 1).
  if (!user) redirect("/login?next=/start");

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 sm:px-6">
      {/*
        `sticky` with a translucent, blurred ground: on Results — the longest
        screen in the product — the way back to Start used to scroll away, and
        the only route back was the browser's own button.
      */}
      <header className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-ground/85 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-4">
          <Link href="/start" className="rounded-lg hover:opacity-80">
            <Wordmark />
          </Link>
          <GrowthNav />
        </div>

        <div className="flex items-center gap-3 text-sm text-muted">
          {/*
            The email is the "you are signed in as" line. It is hidden below
            `sm` rather than wrapped: on a phone it would take the whole second
            row and push the only sign-out button off the fold.
          */}
          <span className="hidden max-w-[16rem] truncate sm:inline" title={user.email ?? ""}>
            {user.email}
          </span>
          <form action="/auth/sign-out" method="post">
            <button
              type="submit"
              className="rounded-lg px-2 py-1 font-medium transition-colors hover:bg-ground hover:text-fg"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="flex-1 py-10">{children}</main>

      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-5 text-xs text-muted">
        {/* Advanced is reachable, but never from the primary nav (FR-GI-A-006). */}
        <Link href="/advanced" className="hover:text-fg">
          Advanced
        </Link>
        <Link href="/next" className="hover:text-fg">
          What came of it
        </Link>
        <span className="ml-auto flex gap-4">
          <Link href="/privacy" className="hover:text-fg">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-fg">
            Terms
          </Link>
        </span>
      </footer>
    </div>
  );
}
