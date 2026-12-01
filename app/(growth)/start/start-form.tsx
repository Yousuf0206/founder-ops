"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import {
  Field,
  FormError,
  btnPrimary,
  formClass,
  inputClass,
  selectClass,
} from "@/app/ui";

import { startAnalysisAction, type StartState } from "./actions";

/**
 * The Start screen form (T-A1; FR-GI-S-002).
 *
 * One required field. The goal is optional and must stay optional — a required
 * second field is the beginning of the setup form v3.0.0 deleted.
 *
 * The three hand-copied input strings this file used to carry are gone; the box,
 * its focus border and the 16px mobile text size now come from `app/ui.tsx`.
 * None of the three had a focus style, so on the product's first screen there
 * was no way to see which field the keyboard was in.
 */

const GOALS = [
  { value: "", label: "Not sure yet" },
  { value: "signups", label: "More signups" },
  { value: "awareness", label: "More awareness" },
  { value: "waitlist", label: "Grow a waitlist" },
  { value: "other", label: "Something else" },
] as const;

export function StartForm() {
  const [state, formAction] = useActionState<StartState, FormData>(startAnalysisAction, {});
  // "Something else" has to be able to say what else, or the goal is a menu
  // with an unusable last option. The field appears only when chosen, so the
  // screen is still one required field wide.
  const [goal, setGoal] = useState("");

  return (
    <form action={formAction} className={formClass}>
      <Field
        label="Your product’s URL"
        htmlFor="url"
        help="We read the page as any visitor would, and respect robots.txt."
      >
        <input
          id="url"
          name="url"
          type="url"
          required
          autoFocus
          maxLength={2000}
          placeholder="https://yourproduct.com"
          className={inputClass}
        />
      </Field>

      <Field
        label="What are you after?"
        htmlFor="goal"
        hint={<span className="text-xs text-muted">optional</span>}
      >
        <select
          id="goal"
          name="goal"
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
          className={selectClass}
        >
          {GOALS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      {goal === "other" && (
        <Field
          label="What are you after, in your words?"
          htmlFor="goal_note"
          hint={<span className="text-xs text-muted">optional</span>}
          help="We write to this, so a phrase is plenty."
        >
          <input
            id="goal_note"
            name="goal_note"
            type="text"
            maxLength={120}
            placeholder="e.g. get 20 schools to trial it this term"
            className={inputClass}
          />
        </Field>
      )}

      <FormError message={state.error} />

      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-col gap-2">
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full sm:w-auto`}>
        {pending && <Spinner />}
        {pending ? "Reading your site…" : "Find my growth hurdles"}
      </button>
      {/* NFR-GI-001 is a <2 min budget; say so rather than letting it feel hung. */}
      {pending && (
        <p className="text-sm text-muted">
          This usually takes under two minutes. Keep this tab open.
        </p>
      )}
    </div>
  );
}

/**
 * The only moving part in the product, and it earns its place: the button sits
 * disabled for up to two minutes while the page is fetched and read, and a
 * static disabled button with changed text is indistinguishable from one that
 * has stopped responding.
 *
 * `animate-spin` is a Tailwind built-in, so there is no keyframe to maintain.
 * `aria-hidden` because the label beside it already says "Reading your site…"
 * — announcing a spinner as well would read the same state twice.
 */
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
