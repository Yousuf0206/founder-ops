"use client";

import { useActionState } from "react";

import { rotateIngestSecretAction, type IngestSecretState } from "./actions";
import { FormError, btnSecondary, panelTight } from "@/app/ui";

export function IngestSecretForm({ hasSecret }: { hasSecret: boolean }) {
  const [state, action, pending] = useActionState<IngestSecretState, FormData>(
    rotateIngestSecretAction,
    {},
  );

  return (
    <div className="mt-3">
      {state.secret ? (
        <div className={`${panelTight} text-sm`}>
          <p className="font-medium">Copy this secret now. It will not be shown again.</p>
          <code className="mt-2 block break-all text-xs">{state.secret}</code>
        </div>
      ) : (
        <form
          action={action}
          onSubmit={(event) => {
            if (hasSecret && !confirm("Replace the current secret? Apps using it will stop working.")) {
              event.preventDefault();
            }
          }}
        >
          <button
            type="submit"
            disabled={pending}
            className={btnSecondary}
          >
            {pending ? "Generating…" : hasSecret ? "Replace secret" : "Generate secret"}
          </button>
        </form>
      )}
      <FormError message={state.error} className="mt-2" />
    </div>
  );
}
