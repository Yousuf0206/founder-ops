"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { runResearchAction, type ResearchState } from "./actions";
import { FormError, btnPrimary, inputClass, textareaClass } from "@/app/ui";

export function ResearchForm({ disabled }: { disabled?: string }) {
  const [state, formAction] = useActionState<ResearchState, FormData>(
    runResearchAction,
    {},
  );

  if (disabled) {
    return (
      <div className="mt-6 rounded-lg border border-warn-line bg-warn-soft p-4 text-sm">
        {disabled}
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="title" className="text-sm font-medium">
          Title <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="title"
          name="title"
          maxLength={200}
          placeholder="Q3 competitor sweep"
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="notes" className="text-sm font-medium">
          Notes
        </label>
        <p className="text-sm text-muted">
          Paste raw customer feedback, support threads, or competitor notes. Findings come back
          labelled Fact, Inference, or Hypothesis. Nothing is sent anywhere.
        </p>
        <textarea
          id="notes"
          name="notes"
          rows={14}
          required
          className={`${textareaClass} font-mono`}
        />
      </div>

      <FormError message={state.error} />

      <div>
        <Submit />
      </div>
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
      {pending ? "Analysing… (up to 60s)" : "Run research"}
    </button>
  );
}
