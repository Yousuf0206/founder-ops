---
id: 0055
title: The Flaky Concurrency Test
stage: green
date: 2026-12-02
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["flaky-test","integration","docker-desktop","readiness","measurement"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - scripts/with-local-supabase.mjs (readiness gate)
 - tests/integration/caps-and-approvals.test.ts (invariant read from the database)
tests:
 - cold start (db reset, run immediately) — 130 passed, gate waited 82.5s
 - warm — 130 passed twice, gate waited 13.2s and 1.7s
 - one run dropped 7 of 10 claims at the transport and still passed
 - npm test — 384 passed
 - npm run check — PASS
 - npm run build — PASS
---

## Prompt

fix the flaky concurrency test

(then, after the background validation run was reaped for memory) validate first

## Response snapshot

**The test was never wrong, and measuring said so.** Immediately after
`supabase db reset` restarts the containers:

    5 requests sequentially   5/5 ok, 76ms
    2 requests in parallel    1 ok, 1 hung the full 15s
    10 in parallel            4 ok, 6 hung
    30 in parallel, warm      30/30 in 170ms

Docker Desktop's port proxy on this machine cannot carry simultaneous Node
connections for a while after a container restart. `curl` works throughout,
which is what made it look like a Node or undici problem at first. No timeout
tuning fixes that.

**So the test now reads its invariant from the database, not from the HTTP
responses.** `claim_ai_run` takes `pg_advisory_xact_lock`, so however the
requests interleave exactly `cap` get a slot — and that is asserted by counting
rows with the service role. Dropped requests are retried sequentially, which
cannot corrupt the result because the cap is enforced in Postgres: a late claim
is refused like any other. The refusal count is asserted with `>=` rather than
exactly, because a request that times out AFTER committing leaves a row the
burst never saw acknowledged and its retry adds a refusal on top.

Vindicated immediately: one validation run dropped **7 of 10 claims** at the
transport, retried them, and still passed. Under the old assertion that run
would have failed as though the cap had leaked a slot.

**A transport failure no longer masquerades as a cap leak.** It used to report
`expected 1 to be 2`, which reads as the cap letting an extra run through — the
one thing the test exists to catch, reported for a reason that had nothing to do
with it. It now says "a claim did not reach the database; this is transport, not
the cap" and lists the errors. That change is what identified the root cause.

**The real fix was the readiness gate, and it fixes the whole suite.** The
preflight probed `/auth/v1/health` once with a 5s budget. Three things were
wrong with that: health answering does not mean the admin API can create users,
which is the first thing every `beforeAll` does; it does not mean PostgREST has
rebuilt its schema cache after the migrations; and one pass does not mean the
stack has settled. It now probes the auth ADMIN endpoint with the same key
`createUser` uses, plus `growth_packs` through PostgREST, and requires three
consecutive passes.

The numbers that justify it: on a cold start the gate waited **82.5 seconds**
and the suite then passed 130/130 — the same scenario that previously failed all
nine files with 130 skipped. The old gate opened at about 1.5s. The ceiling is
180s rather than 90s because 82.5 against 90 is too fine a margin, and the
asymmetry is stark: waiting costs seconds on a cold stack and nothing on a warm
one, while timing out early costs a full red suite that says nothing true.

**A false positive in 0049's own guard, found on the way.** The stale schema
cache made `assertOurSchema` report "this is not this project's database" for
all nine files. The table existed; PostgREST returned `PGRST205 unknown
relation` and the guard read that as the wrong database. The gate now waits for
exactly the table the guard demands, so the two agree.

## Follow-ups

- The guard's message can still mislead during that window if the gate is
  bypassed (a bare `vitest run --project integration` with TEST_SUPABASE_* set
  by hand). Distinguishing PGRST205 from 42P01 inside the guard would close it;
  not done, because the gate now prevents the case that produced it.
- The underlying environment limit is untouched and not ours to fix: this host
  drops simultaneous connections to the local gateway after a container
  restart. The suite now tolerates it rather than depending on it.
- The validation run before this one was killed by Claude Code for system memory
  pressure while idle (570MB free of 8GB), not by any fault of its own. Worth
  knowing when a long local run disappears.
