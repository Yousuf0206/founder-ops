import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/server";

import { AuthCard, AuthShell } from "../../auth-shell";

/**
 * Invitation redemption (T0.10, FR-Q-007).
 *
 * The invitee is not yet a member, so they cannot see the workspace row. All
 * the work happens inside accept_invitation(), a SECURITY DEFINER function
 * that checks the token is live and addressed to the caller's own email before
 * creating the membership.
 */
export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Sign in first, then come back to this same URL.
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  }

  const { error } = await supabase.rpc("accept_invitation", {
    invitation_token: token,
  });

  if (error) {
    return (
      <AuthShell>
        <AuthCard title="This invitation cannot be used" subtitle={error.message}>
          <p className="mt-5 rounded-lg border border-line bg-ground p-4 text-sm text-muted">
            You are signed in as {user.email}. If the invitation was sent to a different
            address, sign out and sign in with that one.
          </p>
          <form action="/auth/sign-out" method="post" className="mt-5 border-t border-line pt-4">
            <button
              type="submit"
              className="text-sm font-medium text-ink underline underline-offset-2"
            >
              Sign out
            </button>
          </form>
        </AuthCard>
      </AuthShell>
    );
  }

  redirect("/");
}
