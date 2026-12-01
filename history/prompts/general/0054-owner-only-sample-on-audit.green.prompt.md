---
id: 0054
title: Owner Only Sample On Audit
stage: green
date: 2026-12-02
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["privacy","rls","migration","audit","plpgsql-bug","supersedes-0053"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0018_failed_run_output.sql (revised: own table, owner policy)
 - app/(ops)/audit/page.tsx (owner-only disclosure)
 - lib/ai/run.ts (p_run_id)
 - tests/integration/failed-run-output.test.ts (11 cases)
tests:
 - npx supabase db reset — 0018 applies from scratch
 - npm run test:integration — 130 passed, three consecutive full runs
 - npm test — 384 passed
 - npm run check — PASS
 - npm run build — PASS
---

## Prompt

what is the design decission you want me to check?

(then) make it owner-only and add it to /audit

## Response snapshot

Four judgement calls were put up for review: the succeeded→failed
reclassification being visible on /audit, the sample being readable by any
member, indefinite retention, and the inclusion of the two lead-summarising
actions. Two were changed.

**Supersedes the column described in 0053.** That migration is revised in place
rather than reversed by a 0019, because it was committed but never pushed and
never applied anywhere but a local test database — shipping a 0019 that undoes a
0018 would leave both in the schema history forever.

**Why a separate table and not a column.** RLS is row-level, so one table cannot
have two audiences, and `/audit` must stay "readable by any member". Restricting
a single column means revoking table-level SELECT and re-granting every other
column by name, because Postgres resolves a privilege check against table-level
OR column-level grants — a column revoke alone does nothing while the table
grant stands. That leaves a list of column names to maintain forever, where a
column added later becomes silently invisible to the app rather than failing
loudly. `ai_run_outputs` gets its own `is_owner` policy instead, and
`ai_run_logs` is untouched.

Writing stays `authenticated` while reading is owner-only: any member whose
generation fails must be able to record that it failed. The editor's own sample
is one they cannot read back, which is asserted rather than assumed.

**A real bug that only a live run found, twice.** `42702 column reference
"run_id" is ambiguous` — the function's parameter was `run_id` and
`ai_run_outputs` has a `run_id` column, so plpgsql could not tell them apart
inside the INSERT. Because the function is atomic, the error rolled the status
update back with it: a pack would have stayed marked `succeeded` with no sample
and nothing to show for the failure.

The first fix, a local variable, was not enough — `on conflict (run_id)` cannot
be table-qualified, so the only name that is unambiguous everywhere is one no
column shares. The parameter is `p_run_id` now, which also matches this
function's own `p_error` and `p_snippet`.

This is the failure mode that `assertOurSchema` was pushed back on in 0049 and
waved through. Here it would have shipped a migration that silently did nothing
on the one path it exists for.

**On /audit.** A collapsed `What the model returned` disclosure with an
owner-only badge, monospace, scroll-capped, and a line stating what was stripped
and that it is safe to delete. The role check decides only whether to ASK: the
policy is the enforcement, and a non-owner's query returns nothing regardless.

## Follow-ups

- `AI run cap > holds under concurrent claims at the boundary` timed out on one
  full run. It passed 3/3 alone and 3/3 on later full runs, and the same
  concurrency tests flaked under load before 0018 existed, so it is load on this
  machine rather than this change. Recorded instead of being re-run until green.
- Retention is unchanged: nothing sweeps old samples, they cascade with the run
  and the workspace. The migration names the query if a sweeper is wanted.
- `learn` and `campaign` still store samples. `redactForDiagnosis` is
  shape-based, so it catches an address or a phone number and will not catch a
  name written in prose. Dropping those two call sites remains a two-line change
  that costs the pack path nothing.
