"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

import { inputClass } from "./auth-shell";

/**
 * The two controls that need the client, and nothing else — the rest of the
 * auth screens stay server-rendered.
 *
 * `useFormStatus` has to be called from inside the <form>, which is why this is
 * a component rather than a prop on the page.
 */

/**
 * A submit button that knows it has been pressed.
 *
 * These forms post to server actions that end in a redirect. On a cold function
 * that is a second or two in which the old button did nothing at all: no
 * feedback, and nothing to stop a second press sending a second request. Worse
 * on sign-up, where the second request is a duplicate account creation that
 * then reports "an account already exists" for the account you just made.
 */
export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
}: {
  children: ReactNode;
  pendingLabel: string;
  variant?: "primary" | "secondary";
}) {
  const { pending } = useFormStatus();

  const base =
    "flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";
  const look =
    variant === "primary"
      ? "bg-accent text-on-accent hover:bg-accent-strong"
      : "border border-line bg-surface hover:bg-ground";

  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${base} ${look}`}>
      {pending ? (
        <>
          <Spinner />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/**
 * Password input with a reveal toggle.
 *
 * A password people cannot see is a password people mistype, and on this screen
 * a mistype costs a round trip and a deliberately vague error ("Incorrect email
 * or password" — it must not reveal whether the address exists). The toggle is
 * a real button so it is reachable by keyboard, and it never submits the form.
 */
export function PasswordInput({
  id,
  name = "password",
  autoComplete,
  minLength,
  required = true,
}: {
  id: string;
  name?: string;
  autoComplete: string;
  minLength?: number;
  required?: boolean;
}) {
  const [shown, setShown] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={shown ? "text" : "password"}
        required={required}
        minLength={minLength}
        maxLength={72}
        autoComplete={autoComplete}
        className={`${inputClass} pr-16`}
      />
      <button
        type="button"
        onClick={() => setShown((value) => !value)}
        className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-muted hover:text-fg"
      >
        {shown ? "Hide" : "Show"}
        <span className="sr-only"> password</span>
      </button>
    </div>
  );
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      className="animate-spin"
    >
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path
        d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
