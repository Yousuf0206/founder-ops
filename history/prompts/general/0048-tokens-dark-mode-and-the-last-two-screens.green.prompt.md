---
id: 0048
title: Tokens Dark Mode And The Last Two Screens
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["ui","design-tokens","dark-mode","ci-guard","tailwind-v4"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - app/globals.css
 - scripts/check-tokens.mjs
 - package.json
 - app/(auth)/onboarding/page.tsx
 - app/(auth)/invite/[token]/page.tsx
 - 43 further files, colour classes only
tests:
 - npm run check:public-env — PASS
 - npm run check:publish-guards — PASS (159 files)
 - npm run check:tokens — PASS (24 tokens), and fails as intended on an injected bad class
 - npm run typecheck — PASS
 - npm run build — PASS (46 static pages)
 - npx vitest run tests/unit — 363 passed
 - visual: /login and /privacy with the dark block temporarily forced on, then reverted
---

## Prompt

Fix all the problems. dark mode, text-red-600, /onboarding and /invite all.

## Response snapshot

**The order mattered.** Dark mode could not be done screen by screen, because the thing
stopping it was 90-odd fixed colour classes that cannot follow a theme. So: name the colours,
then flip them.

Five semantic families — `danger`, `warn`, `success`, `info`, `pending` — each with a text
colour, a `-soft` panel and a `-line` border. `text-white` became `text-on-accent`; all 31
usages sat on `bg-accent`, verified before the swap, and the token exists because in dark mode
the accent is light and its label has to invert.

**The guard is the part worth keeping.** `scripts/check-tokens.mjs` fails on a raw palette
value, and on a class naming a token `@theme` does not declare — which is exactly what
`text-fg` was. It immediately found **30 hardcoded colours my own grep had missed**, in
emerald and violet, palettes I had not thought to search for. That is the argument for the
script in one line: the audit I did by hand was wrong, and the audit that runs every build
was not. Wired into `npm run check`, and negative-tested both ways.

Dark mode follows `prefers-color-scheme` with no toggle — a toggle needs a stored preference
the server render already knows, or every load flashes the wrong theme. `color-scheme: dark`
is set with it, which is what makes the caret, scrollbars and Chrome's autofill overlay follow;
without it autofill paints a pale background over a dark input.

/onboarding and /invite moved onto the shared `AuthShell`. They were the last two pages on the
old bare layout, so signing up meant leaving the new card for an unstyled page on the next step.

## Outcome

- ✅ Impact: Every colour in the app is named by meaning, the whole app follows the system
  theme, and a build now fails rather than silently dropping a colour.
- 🧪 Tests: all five checks plus the build and 363 unit tests pass. Dark values verified in a
  browser by forcing the media query on, then reverting. Integration tests still need a local
  Supabase, which this machine does not run.
- 📁 Files: 2 added (guard, plus the package script), 46 modified.
- 🔁 Next prompts: /onboarding and /invite were verified by build and typecheck only — both sit
  behind a session, so neither was seen rendered. Worth one signed-in pass.
- 🧠 Reflection: I reported "~90 hardcoded colour classes" from a hand-written grep and used
  that number to argue dark mode was too big for one pass. The number was wrong in the
  direction that mattered: there were palettes in the codebase I never searched for. An
  inventory worth acting on should be produced by something that can be re-run.

## Evaluation notes (flywheel)

- Failure modes observed: (1) The Bash heredoc silently halved backslashes, so the first two
  versions of the guard shipped broken regexes that reported "ok" on a file containing
  `text-red-600` — a green result from a test that could not fail. Caught only by deliberately
  injecting a bad class; fixed by writing the file with the editor tool and regex literals.
  (2) The sed pass rewrote class names inside my own code comments, twice.
- Graders run and results (PASS/FAIL): check:public-env PASS, check:publish-guards PASS,
  check:tokens PASS + negative test PASS, typecheck PASS, build PASS, unit 363 PASS,
  dark render PASS (login, privacy).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): always verify a new guard by making it fail first.
  Both broken versions printed "ok" and I nearly believed them.
