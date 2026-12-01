"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { FormError, FormSuccess, btnDanger, btnPrimary, inputClass, panelClass, textareaClass } from "@/app/ui";

import {
  decideCampaignAction,
  runCampaignAction,
  type CampaignState,
} from "./actions";

export function CampaignForm({ disabled }: { disabled?: string }) {
  const [state, formAction] = useActionState<CampaignState, FormData>(
    runCampaignAction,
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
        <label htmlFor="goal" className="text-sm font-medium">
          Goal
        </label>
        <textarea
          id="goal"
          name="goal"
          rows={3}
          required
          placeholder="Get 200 matric students onto the free tier before exam season"
          className={textareaClass}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="audience" className="text-sm font-medium">
          Audience <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="audience"
          name="audience"
          placeholder="Parents in Lahore and Karachi"
          className={inputClass}
        />
      </div>

      <FormError message={state.error} />

      <p className="text-xs text-muted">
        Campaigns go through the same approval queue as content. The email draft is a draft —
        this system sends nothing.
      </p>

      <div>
        <Submit idle="Draft campaign" busy="Drafting… (up to 60s)" />
      </div>
    </form>
  );
}

export function CampaignDecision({
  campaignId,
  status,
}: {
  campaignId: string;
  status: string;
}) {
  const [state, formAction] = useActionState<CampaignState, FormData>(
    decideCampaignAction,
    {},
  );

  if (status !== "awaiting_approval" && status !== "draft") {
    return (
      <p className={`${panelClass} mt-8 text-sm text-muted`}>
        This campaign has been decided.
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className={`${panelClass} mt-8`}
    >
      <input type="hidden" name="campaign_id" value={campaignId} />
      <h2 className="text-sm font-medium">Decision</h2>

      <textarea
        name="notes"
        rows={2}
        placeholder="Notes (optional)"
        className={`${textareaClass} mt-3`}
      />

      <FormError message={state.error} className="mt-2" />
      <FormSuccess message={state.done} className="mt-2" />

      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          name="decision"
          value="approved"
          className={btnPrimary}
        >
          Approve
        </button>
        <button
          type="submit"
          name="decision"
          value="rejected"
          className={btnDanger}
        >
          Reject
        </button>
      </div>
    </form>
  );
}

function Submit({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={btnPrimary}
    >
      {pending ? busy : idle}
    </button>
  );
}
