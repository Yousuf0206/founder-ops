---
id: 0047
title: Signed Out Screens Get A Surface
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["ui","auth","design-tokens","accessibility","tailwind-v4"]
links:
  spec: specs/004-recovery/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - app/globals.css
 - app/(auth)/auth-shell.tsx
 - app/(auth)/auth-controls.tsx
 - app/(auth)/login/page.tsx
 - app/(auth)/forgot-password/page.tsx
 - app/(auth)/reset-password/page.tsx
 - tests/unit/legal-pages.test.ts
tests:
 - npm run typecheck — PASS
 - npm run build — PASS
 - npx vitest run tests/unit — 363 passed
 - tests/integration/* — skipped, no local Supabase on this machine (pre-existing)
 - visual check at 1358px on localhost: /login, /login?mode=signup with an error, /forgot-password
---

## Prompt

first commit and push the latest files. then work on your finding. make it what it is so the user feels the app worth using

## Response snapshot

Committed and pushed the two outstanding sessions first (`84f1822`: X's pricing read from X's
own docs, the task split into rates / decision / spending cap, plus PHRs 0045 and 0046).

Then the login review's findings, as `a7f4eca`.

**The one real bug.** `text-fg` was used in five places and defined nowhere. Tailwind v4 is
CSS-first with no config file, so an undefined token generates no class: the login lead
paragraph silently kept its inherited colour and four `hover:text-fg` states in the growth
screens did nothing. Defining `--color-fg` fixes all five. Added `danger` / `danger-soft` /
`danger-line` as well, because errors were `text-red-600` — a raw palette value in a codebase
that otherwise names its colours — and one `:focus-visible` ring, since the default is
invisible against the accent button.

**The design problem was the absence of a container.** The page was left-aligned grey text on
a flat background; the only bordered element was the Google button, so that read as the panel.
Two new files — `auth-shell.tsx` (server: shell, card, error, field) and `auth-controls.tsx`
(client: the only two controls that need JS) — now serve login, forgot-password and
reset-password, so the three cannot drift apart.

Fixed with them: `min-h-dvh` instead of `min-h-screen` (vh excludes mobile browser chrome) and
`py-10` so overflowing content scrolls from the top rather than having its head clipped by
`justify-center`; label-to-input spacing tighter than field-to-field, which had made "Password"
look attached to the email input above it; a submit button that disables and names what it is
doing; a password reveal; "Forgot password?" at readable size beside its own label; the error
as a bordered panel next to the fields instead of loose red text above the Google button.

**Copy unchanged** (004 T-1.1, SC-09). The promise moved above the card and the three specifics
below it, so a returning user reaches the password field without reading the pitch — previously
the form was under the fold on a laptop. The `· ` middots typed into those list items became
real markers, hidden from assistive tech.

**Deliberately not done: dark mode.** It was in the findings, but the app carries ~90 hardcoded
light-only colour classes (`bg-amber-50`, `text-red-600`, `bg-red-50`) outside these screens.
Dark tokens today would leave light islands on every other page, which is worse than no dark
mode. It needs its own pass over those classes first.

## Outcome

- ✅ Impact: The only screen a visitor or platform reviewer can reach without an account now
  looks like a product. A dead design token and four inert hover states are gone.
- 🧪 Tests: typecheck, build and 363 unit tests pass; the one failing unit test was mine —
  `legal-pages` asserted the privacy/terms links were in `login/page.tsx`, and they are now in
  the shell. Rewritten to assert the shell and that the public pages use it, which is the
  stronger claim. Integration tests skip without a local Supabase.
- 📁 Files: 2 added, 5 modified.
- 🔁 Next prompts: dark mode as its own pass; `text-red-600` → `text-danger` across the
  remaining 26 usages; the same card treatment for /onboarding and /invite.
- 🧠 Reflection: The undefined token explains the symptom the owner reacted to. The hierarchy
  looked accidental because one of its colours was never applied — a class that generates
  nothing fails silently in exactly the way a missing import does not.

## Evaluation notes (flywheel)

- Failure modes observed: shipped a UI change that broke a test asserting on file *contents*
  rather than behaviour; caught by the suite, but it is a reminder that source-grep tests
  encode a file layout and will fire on any refactor that is otherwise correct.
- Graders run and results (PASS/FAIL): typecheck PASS, build PASS, unit PASS (363),
  visual check PASS at desktop width for all three screens and both login modes.
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): nothing checks that a token referenced by a
  utility class actually exists. A script over `app/**` matching `(text|bg|border)-([a-z-]+)`
  against the `@theme` block would have caught `text-fg` the day it was written, and would
  run in `npm run check` beside `check:public-env`.
