---
id: 0049
title: Shared UI Vocabulary And The Integration Suite
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["ui","design-system","tailwind-v4","testing","supabase-local","vitest"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - app/ui.tsx (new — the shared vocabulary)
 - app/globals.css (shadow out of @theme, into @utility)
 - app/(growth)/growth-nav.tsx (new), app/(ops)/ops-nav.tsx (new)
 - app/(growth)/layout.tsx (sign-out), app/(ops)/layout.tsx
 - app/(auth)/auth-shell.tsx (primitives re-exported, not redefined)
 - app/(ops)/status-pill.tsx, app/(ops)/leads/page.tsx (tone tables merged)
 - vitest.workspace.ts (new), vitest.config.ts, package.json
 - scripts/with-local-supabase.mjs (new), tests/helpers/supabase.ts
 - docs/testing.md (new), tests/unit/nav-contract.test.ts
 - 60 further screen files, class strings only
tests:
 - npm run check:public-env — PASS
 - npm run check:publish-guards — PASS (162 files)
 - npm run check:tokens — PASS (24 tokens)
 - npm run typecheck — PASS
 - npm run build — PASS, and the built CSS asserted for 14 new utilities
 - npm test (unit project) — 364 passed
 - npm run test:integration — 120 passed, 8 files, 0 skipped (was 0 passed, 8 files failing)
 - npm run verify — PASS end to end
 - NOT verified: the assertOurSchema guard added last; see Follow-ups
---

## Prompt

The /start screen of the app is same boring and problematic I guess. Did you check? which else screens are left complete it

(then) So did the sign out problem is solved. Secondly the 8 failing integration files, and 120 skipped test need to be fixed. do what ever is needed to fix all the problems

## Response snapshot

**The design system existed; it was trapped.** `AuthShell`'s primitives lived inside
`app/(auth)/` — a route group — so no other screen could import them. Those six auth files
were the only files in the app containing a `shadow-` or a `focus:` style. `/start` carried
three hand-copied input strings, none with a focus border, on the product's first screen.

Moved the vocabulary to `app/ui.tsx`, under `app/` deliberately: `scripts/check-tokens.mjs`
walks that tree and nothing else, so a primitive in `components/` would be the one file
allowed to hard-code `text-red-600`. Then all 28 screens were brought onto it.

Adoption: 6 files → 57. Hand-copied input strings: 18 files → 0. Raw accent buttons: 20+ → 0.
Controls with a focus border outside auth: 0 → 43. Copies of the status-colour table: 3 → 1.

**Two real bugs, not cosmetics.**

The growth shell had no sign-out. Nav was `Start · Results` plus an `Advanced` footer link,
and the app's only sign-out was in the ops header — so the simple path was a path you could
not get out of. Fixed, and pinned by `tests/unit/nav-contract.test.ts`.

The card shadow would have been wrong in dark mode. Tailwind v4 treats a `--shadow-*` theme
key differently from `--color-*`: a colour compiles to `var(--color-accent)` and follows the
media query, but a shadow is compiled with its value INLINED, so a dark-mode override of the
theme key is dead code. Caught by reading the built CSS, not by reasoning. It is now a plain
custom property read through `@utility`, and the output is
`.shadow-card{box-shadow:var(--shadow-card)}` with both declarations present.

Also: `Mark` hard-coded `#2b5cd9` as an SVG attribute, invisible to `check:tokens` because it
is not a class. `pack-post.tsx` had a local `Field` shadowing the shared one with no `id` on
any input, so five labels were bound to nothing. Both navs had no active state, and the ops
sidebar needs longest-match or `/advanced/publish` lights up Overview too.

**The integration suite was never broken.** Two separate causes, both environmental.

First, there was no local database — Docker was not running. With the stack up and all 17
migrations applied, 5 of 8 files went green immediately.

Second, the remaining three — `auto-mode`, `caps-and-approvals`, `publish-path` — died in
`beforeAll` with `AuthRetryableFetchError: fetch failed` after ~31s, and passed in ~4s when
run alone. Eight vitest workers creating and deleting users at once is more than the local
GoTrue will hold open, and it surfaces as a dropped socket rather than a 429. The integration
project now runs one file at a time (`vitest.workspace.ts`). That cost ~20s and took the
suite from 0 passing to 120.

Removing `include` from the root vitest config was required: a project that `extends` it
inherited the root glob, so both projects matched every file and the suite reported 968 tests
and 68 files — each one run twice, unit files labelled `|integration|`.

**The stale-credential trap.** `.env` held `TEST_SUPABASE_*` values that no longer reached the
running stack, and a stale copy is indistinguishable from a database that is down — both
arrive as `fetch failed` 30s into a hook. `scripts/with-local-supabase.mjs` now reads the URL
and keys from `supabase status` at run time and passes them to the child, so there is nothing
stored to go stale. Verified: with the lumo-ops stack down and another project answering 200
on 54321, `npm run test:integration` refuses rather than running against the neighbour.

That neighbour mattered. A full `insightvault` Supabase stack was on 54321/54322, and local
Supabase gives every project the same anon and service-role keys — so a stale
`TEST_SUPABASE_URL` would have authenticated happily against it and created and deleted users
in it. The guards in `testEnv()` do not catch that: they block production and non-local hosts,
and `127.0.0.1` passes both. Its containers were stopped with `docker stop` (reversible, unlike
`supabase stop`, which removes them) and restored db-first afterwards.

## Follow-ups

- `assertOurSchema` in `tests/helpers/supabase.ts` is unverified against a live run. It was
  added after the 120/120 green run, and it gates every `createUser`, so if its
  `growth_packs` probe misbehaves it turns 120 passes into 120 failures. Pushed unverified
  by explicit decision. Run `npm run test:integration` to settle it.
- The ops screens keep their own `text-xl` heading scale rather than the growth `PageHeader`
  (`text-2xl` + lead). They are consistent with each other; adopting the product's scale
  across 18 dense operator screens is a deliberate open question, not an oversight.
- The storage container fails its health check on this machine for every project, so
  `supabase start --ignore-health-check` is needed. Nothing the tests use touches storage.
