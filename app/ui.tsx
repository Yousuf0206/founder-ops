import type { ReactNode } from "react";

/**
 * The shared UI vocabulary. Every screen in the app draws from this file.
 *
 * It exists because the design work had been done exactly once, on the auth
 * screens, and it was trapped in `app/(auth)/auth-shell.tsx` — a route-group
 * file, so no screen outside that group could import it. The result was
 * measurable: `AuthShell`'s six importers were the only files in the entire app
 * containing a `shadow-` or a `focus:` style, while eighteen other files
 * carried their own hand-copied `rounded-md border border-line bg-surface`
 * input string. Start had three copies of it, none with a focus ring.
 *
 * The rule this file enforces is the same one `globals.css` enforces for
 * colour: a screen names an intent (`inputClass`, `Card`, `Note tone="warn"`),
 * never a measurement. When the radius or the focus treatment changes it
 * changes in one place, and a screen cannot silently drift.
 *
 * It lives under `app/` rather than in a `components/` directory on purpose:
 * `scripts/check-tokens.mjs` walks `app/` and nothing else, so a primitive
 * placed outside it would be the one file in the project allowed to hard-code
 * `text-red-600`.
 *
 * Deliberately server-safe — no "use client", no hooks, no event handlers — so
 * that a server component can render a Card and a client form can render a
 * Field from the same module. Anything needing state belongs in the screen.
 */

/* ------------------------------------------------------------------ surfaces */

/**
 * The radius scale, fixed at three steps. Before this the app used
 * `rounded-md` 88 times and `rounded-lg` 103 times with no rule distinguishing
 * them, which is how two adjacent panels on Results ended up with different
 * corners.
 *
 *   card ....... 2xl — a page's primary surface
 *   panel ...... xl  — a block or row sitting inside or beneath one
 *   control .... lg  — anything you type in or press
 */
export const cardClass =
  "rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-7";

/** A block that sits on the page without claiming to be the page's subject. */
export const panelClass = "rounded-xl border border-line bg-surface p-4";

/** The same, for a block inside another block, where p-4 doubles up. */
export const panelTight = "rounded-xl border border-line bg-surface p-3";

/** A row in a list of things — same surface, tighter, and hoverable. */
export const rowClass =
  "rounded-xl border border-line bg-surface p-4 transition-colors hover:border-muted/40";

/**
 * A page's primary surface, with its heading inside it.
 *
 * `title` is optional because some screens (Results, Publish) put several cards
 * on one page where only the page itself is titled.
 */
export function Card({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`${cardClass} ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold tracking-tight">{title}</h2>}
            {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * The heading block at the top of a screen.
 *
 * `lead` is `text-base` rather than `text-sm`: this is the one sentence that
 * tells someone what the screen is for, and on Start it was the only prose on
 * the page.
 */
export function PageHeader({
  title,
  lead,
  actions,
}: {
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {lead && <p className="mt-2 max-w-prose text-base text-muted">{lead}</p>}
      </div>
      {actions}
    </div>
  );
}

/**
 * A labelled region of a screen, below the page heading.
 *
 * The uppercase micro-heading was already the ops and Next convention; this
 * makes it one implementation so the tracking and colour cannot drift.
 */
export function Section({
  title,
  actions,
  children,
  className = "",
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`mt-8 ${className}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Nothing here yet — said on the same surface as the thing that will be here. */
export function EmptyState({ children }: { children: ReactNode }) {
  return <div className={`${emptyClass} text-center`}>{children}</div>;
}

/* ------------------------------------------------------------------ controls */

/**
 * The one input treatment.
 *
 * `text-base sm:text-sm` is load-bearing on mobile, not a typographic
 * preference: iOS Safari zooms the viewport when a focused input's text is
 * under 16px, and the zoom is not undone when the field blurs, so a founder who
 * taps the URL field on Start is left on a page scrolled sideways.
 *
 * The focus treatment is a border *and* the global `:focus-visible` outline
 * from `globals.css`. The outline alone is browser-dependent and sits outside
 * the control; the border change is what makes the active field obvious when
 * several are stacked.
 */
export const controlClass =
  "rounded-lg border border-line bg-surface px-3 py-2.5 text-base text-fg placeholder:text-muted/70 focus:border-accent disabled:opacity-60 sm:text-sm";

/**
 * The same box, full width — what a stacked form field wants.
 *
 * Kept separate from `controlClass` because the ops screens have a dozen
 * fixed-width controls (`w-24` for a cap, `w-32` for a date) and appending a
 * width to a string that already contains `w-full` is a coin toss: Tailwind
 * resolves a conflict by stylesheet order, not by the order you wrote the
 * classes in. A control with a width of its own composes `controlClass`.
 */
export const inputClass = `w-full ${controlClass}`;

/** Selects need the same box, minus the placeholder colour they cannot have. */
export const selectClass = inputClass;

/** `leading-relaxed` because these hold paragraphs, and `resize-y` only: a
 *  horizontally resizable textarea can be dragged outside its own card. */
export const textareaClass = `w-full resize-y leading-relaxed ${controlClass}`;

/**
 * A list of rows sharing one surface, divided rather than separated.
 *
 * The ops screens use this for every table-like list — fifteen of them had the
 * `divide-y divide-line rounded-lg border border-line bg-surface` string
 * written out by hand, which is how some of those lists ended up with
 * `rounded-lg` corners next to `rounded-md` panels.
 */
export const listClass = "divide-y divide-line rounded-xl border border-line bg-surface";

/** The dashed "nothing here yet" box, as a class for a list that needs no node. */
export const emptyClass =
  "rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-sm text-muted";

/**
 * Buttons. `disabled:opacity-60` is on every one of them because every
 * submitting form in this app drives it from `useFormStatus`.
 */
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const btnPrimary = `${btnBase} bg-accent text-on-accent hover:bg-accent-strong`;

/** The second action beside a primary one — same weight of box, no fill. */
export const btnSecondary = `${btnBase} border border-line bg-surface text-fg hover:border-muted/50`;

/** Destructive, and it has to look it: reject, revoke, cancel, disconnect. */
export const btnDanger = `${btnBase} border border-danger-line bg-danger-soft text-danger hover:border-danger`;

/** A text-weight action inside a row, where a boxed button would shout. */
export const btnGhost =
  "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-accent transition-colors hover:bg-accent/10 disabled:opacity-60";

/** Small, for the second action in a dense row. Same vocabulary, less padding. */
export const btnSmall = "px-3 py-1.5 text-xs";

/**
 * A label bound to its own control, with the label-to-input gap deliberately
 * smaller than the gap between fields. With one uniform gap — which is what
 * every form in this app used — "Password" sat exactly as close to the email
 * input above it as to its own, so the eye grouped it with the wrong control.
 *
 * `hint` goes on the baseline beside the label (for "optional", or a "forgot?"
 * link); `help` goes underneath the control, where it describes what to type.
 */
export function Field({
  label,
  htmlFor,
  hint,
  help,
  children,
}: {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label className="text-sm font-medium" htmlFor={htmlFor}>
          {label}
        </label>
        {hint}
      </div>
      {children}
      {help && <p className="text-sm text-muted">{help}</p>}
    </div>
  );
}

/** The gap between fields in a form. One value, so forms cannot drift apart. */
export const formClass = "flex flex-col gap-5";

/* ------------------------------------------------------------------- notices */

/**
 * Status tones, written out as literal class strings.
 *
 * They cannot be built from a template (`bg-${tone}-soft`): Tailwind v4 scans
 * source text for complete class names and there is no config file to safelist
 * against, so a composed name generates no CSS at all — the same silent failure
 * `check:tokens` exists to catch.
 */
const TONES = {
  danger: "border-danger-line bg-danger-soft text-danger",
  warn: "border-warn-line bg-warn-soft text-warn",
  success: "border-success-line bg-success-soft text-success",
  info: "border-info-line bg-info-soft text-info",
  pending: "border-pending-line bg-pending-soft text-pending",
  neutral: "border-line bg-ground text-muted",
} as const;

export type Tone = keyof typeof TONES;

/**
 * Something the reader needs to know, on a surface that says what kind of thing
 * it is. `role` defaults to `status`; an error passes `alert` so a screen
 * reader interrupts rather than waiting for a pause.
 */
export function Note({
  tone = "info",
  title,
  children,
  role = "status",
  className = "",
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  role?: "status" | "alert";
  className?: string;
}) {
  return (
    <div
      role={role}
      className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]} ${className}`}
    >
      {title && <p className="font-medium">{title}</p>}
      {children && <div className={title ? "mt-1" : undefined}>{children}</div>}
    </div>
  );
}

/**
 * One error presentation for every form in the app.
 *
 * It was loose `text-danger` text in most places — far from the fields it was
 * about, and easy to read as body copy. A tinted panel with a border reads as a
 * thing that went wrong, and `role="alert"` announces it.
 */
export function FormError({
  message,
  className,
}: {
  message?: string | null;
  className?: string;
}) {
  if (!message) return null;
  return (
    <Note tone="danger" role="alert" className={className}>
      {message}
    </Note>
  );
}

/** Its counterpart: the form worked. Same box, so they occupy the same space. */
export function FormSuccess({
  message,
  className,
}: {
  message?: string | null;
  className?: string;
}) {
  if (!message) return null;
  return (
    <Note tone="success" role="status" className={className}>
      {message}
    </Note>
  );
}

/** A short, inline state label: a status, a role, a count. */
export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------- the mark */

/**
 * The product mark.
 *
 * `fill="var(--color-accent)"` rather than the `#2b5cd9` literal it was written
 * with: that hex is the light-mode accent, and on a dark ground it is a dark
 * blue square with white strokes sitting on near-black. `check:tokens` does not
 * catch it because it is an SVG attribute rather than a class, which is exactly
 * why it survived.
 *
 * `app/icon.svg` keeps its literals — a favicon is rendered by the browser
 * chrome outside our stylesheet, so it has no theme to follow.
 */
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="Lumo Grow"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="var(--color-accent)" />
      <path
        d="M11 8v13h10"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The wordmark as it appears in a header: mark plus name, one implementation. */
export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={size} />
      <span className="text-sm font-semibold tracking-tight">Lumo Grow</span>
    </span>
  );
}
