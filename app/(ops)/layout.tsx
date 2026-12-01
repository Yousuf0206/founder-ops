import Link from "next/link";
import { redirect } from "next/navigation";

import { getOpsSession } from "@/lib/auth/session";
import { Badge, Wordmark, btnSecondary, btnSmall, controlClass } from "@/app/ui";

import { OpsNav } from "./ops-nav";
import { switchWorkspaceAction } from "./workspace-actions";

/**
 * The membership gate (T0.7).
 *
 * Two cases, deliberately distinguished:
 *   - no session             → send to login
 *   - session, no membership → send to /onboarding to create a workspace;
 *                              no workspace data is fetched
 *
 * This is the outer of two gates. RLS underneath is the one that actually
 * protects the rows; this exists so the UI routes clearly rather than showing
 * an empty shell. (Constitution VII)
 */

export default async function OpsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getOpsSession();

  if (!session) {
    const supabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
    if (!supabaseConfigured) redirect("/login");

    const { createSupabaseServerClient } = await import("@/lib/db/server");
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    // Signed in but no workspace yet: a new sign-up. Let them create one.
    redirect("/onboarding");
  }

  const { activeWorkspace, email, memberships } = session;

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6">
      <header className="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-ground/85 px-6 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-3">
          {/* The way back to the product. Advanced is a detour from Start, not a rival home. */}
          <Link href="/start" className="rounded-lg hover:opacity-80">
            <Wordmark />
          </Link>
          <span aria-hidden="true" className="text-line">
            /
          </span>
          <span className="truncate text-sm text-muted">{activeWorkspace.workspaceName}</span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 text-sm text-muted">
          {memberships.length > 1 && (
            <form action={switchWorkspaceAction} className="flex items-center gap-2">
              <label htmlFor="workspace_id" className="sr-only">
                Workspace
              </label>
              <select
                id="workspace_id"
                name="workspace_id"
                defaultValue={activeWorkspace.workspaceId}
                className={`${controlClass} max-w-[14rem] py-1.5 text-sm`}
              >
                {memberships.map((m) => (
                  <option key={m.workspaceId} value={m.workspaceId}>
                    {m.workspaceName}
                  </option>
                ))}
              </select>
              <button type="submit" className={`${btnSecondary} ${btnSmall}`}>
                Switch
              </button>
            </form>
          )}
          <Link href="/onboarding" className="hover:text-fg">
            + New workspace
          </Link>
          <Badge>
            <span className="uppercase tracking-wide">{activeWorkspace.role}</span>
          </Badge>
          <Link
            href="/account"
            className="hidden max-w-[16rem] truncate hover:text-fg sm:inline"
            title={email}
          >
            {email}
          </Link>
          <form action="/auth/sign-out" method="post">
            <button
              type="submit"
              className="rounded-lg px-2 py-1 font-medium transition-colors hover:bg-surface hover:text-fg"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <div className="flex flex-1 gap-8 py-8">
        <OpsNav />
        {/* min-w-0 so a wide child — a log line, a pasted URL — scrolls inside
            the column instead of pushing the sidebar off the page. */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <footer className="border-t border-line py-5 text-xs text-muted">
        <p>
          Publishes only to accounts this workspace connected, under its publish mode, after the
          claim check and daily cap. Leads are never contacted automatically.
        </p>
        <p className="mt-2">
          <Link href="/privacy" className="underline">
            Privacy
          </Link>
          {" · "}
          <Link href="/terms" className="underline">
            Terms
          </Link>
        </p>
      </footer>
    </div>
  );
}
