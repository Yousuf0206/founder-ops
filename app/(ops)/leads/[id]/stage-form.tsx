"use client";

import { useActionState } from "react";

import { setStageAction, type StageState } from "../actions";
import { FormError, FormSuccess, btnSecondary, selectClass } from "@/app/ui";

const STAGES = [
  "new",
  "classified",
  "reviewing",
  "contacted",
  "qualified",
  "archived",
] as const;

/**
 * Moves a lead through the team's own pipeline.
 *
 * "Contacted" records that a human reached out by some other means. Selecting
 * it sends nothing — Lumo Grow has no path to a lead's inbox.
 */
export function StageForm({ leadId, stage }: { leadId: string; stage: string }) {
  const [state, formAction] = useActionState<StageState, FormData>(setStageAction, {});

  return (
    <form action={formAction} className="mt-8 border-t border-line pt-4">
      <input type="hidden" name="lead_id" value={leadId} />

      <label htmlFor="stage" className="text-sm font-medium">
        Stage
      </label>
      <div className="mt-2 flex items-center gap-2">
        <select
          id="stage"
          name="stage"
          defaultValue={stage}
          className={selectClass}
        >
          {STAGES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className={btnSecondary}
        >
          Update
        </button>
      </div>

      <p className="mt-2 text-xs text-muted">
        Marking &ldquo;contacted&rdquo; records that a person reached out themselves. It sends
        nothing.
      </p>

      <FormError message={state.error} className="mt-2" />
      <FormSuccess message={state.done} className="mt-2" />
    </form>
  );
}
