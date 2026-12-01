import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/server";
import { firstIssue, resetPasswordSchema } from "@/lib/validation/auth";

import { PasswordInput, SubmitButton } from "../auth-controls";
import { AuthCard, AuthShell, Field, FormError } from "../auth-shell";

const EXPIRED = `/forgot-password?error=${encodeURIComponent(
  "That reset link has expired or was already used. Request a new one.",
)}`;

/**
 * Choose a new password. Reachable only with the recovery session that
 * /auth/callback creates from a reset link.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(EXPIRED);

  async function setNewPassword(formData: FormData) {
    "use server";

    const back = (message: string) => `/reset-password?error=${encodeURIComponent(message)}`;

    const parsed = resetPasswordSchema.safeParse({
      password: formData.get("password"),
      confirm: formData.get("confirm"),
    });
    if (!parsed.success) redirect(back(firstIssue(parsed.error)));

    const server = await createSupabaseServerClient();
    const {
      data: { user: caller },
    } = await server.auth.getUser();
    if (!caller) redirect(EXPIRED);

    const { error } = await server.auth.updateUser({ password: parsed.data.password });
    if (error) redirect(back(error.message));

    redirect("/");
  }

  return (
    <AuthShell>
      <AuthCard title="Choose a new password" subtitle={`For ${user.email}`}>
        <FormError message={params.error} className="mt-5" />

        <form action={setNewPassword} className="mt-5 flex flex-col gap-4">
          <Field
            label="New password"
            htmlFor="password"
            hint={<span className="text-xs text-muted">At least 8 characters</span>}
          >
            <PasswordInput id="password" autoComplete="new-password" minLength={8} />
          </Field>

          <Field label="Confirm new password" htmlFor="confirm">
            <PasswordInput
              id="confirm"
              name="confirm"
              autoComplete="new-password"
              minLength={8}
            />
          </Field>

          <SubmitButton pendingLabel="Saving…">Save password</SubmitButton>
        </form>
      </AuthCard>
    </AuthShell>
  );
}
