"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { generateSummaryAction, type InsightsState } from "./actions";
import { FormError, FormSuccess, btnPrimary } from "@/app/ui";

export function SummaryForm({ disabled }: { disabled?: string }) {
  const [state, formAction] = useActionState<InsightsState, FormData>(generateSummaryAction, {});

  if (disabled) {
    return <p className="mt-3 rounded-lg border border-warn-line bg-warn-soft p-3 text-sm">{disabled}</p>;
  }

  return (
    <form action={formAction} className="mt-3 flex flex-col gap-2">
      <div>
        <Submit />
      </div>
      <FormError message={state.error} />
      <FormSuccess message={state.done} />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={btnPrimary}
    >
      {pending ? "Reviewing posts… (up to 60s)" : "Summarise what worked"}
    </button>
  );
}
