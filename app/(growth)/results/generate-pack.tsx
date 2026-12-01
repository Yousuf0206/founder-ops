"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { FormError, btnPrimary } from "@/app/ui";

import { generatePackAction, type PackState } from "./actions";

/**
 * The "Generate pack" control.
 *
 * It lives in the results route because that is where the action does, and it
 * is rendered inside both Results panels — generating is an ACTION on Results,
 * never a destination of its own (constitution R2, FR-GI-H-003).
 */
export function GeneratePack({ label = "Write my posts" }: { label?: string }) {
  const [state, formAction] = useActionState<PackState, FormData>(generatePackAction, {});

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <Submit label={label} />
      <FormError message={state.error} />
    </form>
  );
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <>
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full sm:w-auto`}>
        {pending && <Spinner />}
        {pending ? "Writing your posts…" : label}
      </button>
      {pending && (
        <p className="text-sm text-muted">
          This usually takes under two minutes. Keep this tab open.
        </p>
      )}
    </>
  );
}

/** Same spinner as Start, for the same reason: this button waits two minutes. */
function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 animate-spin"
      fill="none"
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
      <path
        d="M14.5 8A6.5 6.5 0 0 0 8 1.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
