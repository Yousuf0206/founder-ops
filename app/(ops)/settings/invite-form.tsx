"use client";

import { useActionState } from "react";

import { createInvitationAction, type InviteState } from "./actions";
import { FormError, FormSuccess, btnPrimary, controlClass, selectClass } from "@/app/ui";

export function InviteForm() {
  const [state, action, pending] = useActionState<InviteState, FormData>(
    createInvitationAction,
    {},
  );

  return (
    <form action={action} className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="invite-email" className="sr-only">
          Email
        </label>
        <input
          id="invite-email"
          name="email"
          type="email"
          required
          placeholder="teammate@example.com"
          className={`${controlClass} min-w-0 flex-1`}
        />
        <label htmlFor="invite-role" className="sr-only">
          Role
        </label>
        <select
          id="invite-role"
          name="role"
          defaultValue="editor"
          className={selectClass}
        >
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
        <button
          type="submit"
          disabled={pending}
          className={btnPrimary}
        >
          {pending ? "Inviting…" : "Invite"}
        </button>
      </div>
      <FormError message={state.error} />
      <FormSuccess message={state.done} />
    </form>
  );
}
