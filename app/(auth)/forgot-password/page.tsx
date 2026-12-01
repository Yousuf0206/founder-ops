import Link from "next/link";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/server";
import { isEmailConfigured } from "@/lib/email/notify";
import { sendPasswordResetEmail } from "@/lib/email/password-reset";
import { trustedSiteOrigin } from "@/lib/http/origin";
import { firstIssue, forgotPasswordSchema } from "@/lib/validation/auth";

import { SubmitButton } from "../auth-controls";
import { AuthCard, AuthShell, Field, FormError, inputClass } from "../auth-shell";

/**
 * Forgot password: emails a reset link. The link lands on /auth/callback,
 * which signs the user in with a recovery session and forwards to
 * /reset-password to choose a new password.
 */
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const params = await searchParams;

  async function sendResetLink(formData: FormData) {
    "use server";

    const back = (message: string) =>
      `/forgot-password?error=${encodeURIComponent(message)}`;

    const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
    if (!parsed.success) redirect(back(firstIssue(parsed.error)));

    const origin = await trustedSiteOrigin();

    // Preferred: our own email via Resend, with a link that works on any device
    // regardless of Supabase dashboard settings. Same response whether or not
    // the account exists.
    if (isEmailConfigured()) {
      try {
        await sendPasswordResetEmail(parsed.data.email, origin);
      } catch (error) {
        console.error("Password reset email failed:", error);
        redirect(back("We couldn't send the email right now. Try again in a few minutes."));
      }
      redirect("/forgot-password?sent=1");
    }

    // Fallback until Resend is configured: Supabase's own mailer.
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });

    // Supabase answers the same whether or not the account exists, so showing
    // its errors does not reveal which emails are registered.
    if (error) {
      redirect(
        back(
          error.status === 429
            ? "Too many reset requests. Wait a few minutes and try again."
            : error.message,
        ),
      );
    }

    redirect("/forgot-password?sent=1");
  }

  return (
    <AuthShell>
      <AuthCard
        title="Reset your password"
        subtitle={
          params.sent
            ? undefined
            : "Enter your account email and we'll send you a link to set a new password."
        }
      >
        {params.sent ? (
          <p className="mt-5 rounded-lg border border-line bg-ground p-4 text-sm">
            If an account exists for that email, a reset link is on its way. You can open it
            on any device. It expires in one hour.
          </p>
        ) : (
          <>
            <FormError message={params.error} className="mt-5" />

            <form action={sendResetLink} className="mt-5 flex flex-col gap-4">
              <Field label="Email" htmlFor="email">
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  className={inputClass}
                  placeholder="you@example.com"
                />
              </Field>
              <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
            </form>
          </>
        )}

        <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
          <Link
            href="/login"
            className="font-medium text-ink underline underline-offset-2"
          >
            Back to sign in
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
