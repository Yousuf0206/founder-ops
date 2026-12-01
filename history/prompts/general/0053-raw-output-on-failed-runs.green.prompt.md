---
id: 0053
title: Raw Output On Failed Runs
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["diagnostics","privacy","migration","ai-run-logs","rls","security-definer"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0018_failed_run_output.sql (new column + record_run_failure)
 - lib/ai/run.ts (redactForDiagnosis, recordRunFailure)
 - lib/growth/pack.ts, lib/growth/analyze.ts, lib/ai/research.ts,
   lib/analyze/run.ts, lib/learn/summary.ts (all five unreadable-output paths)
 - tests/unit/run-diagnosis.test.ts (new, 7 cases)
 - tests/integration/failed-run-output.test.ts (new, 6 cases)
tests:
 - npx supabase db reset — 0018 applies from scratch
 - npm run test:integration — 126 passed across 9 files, two consecutive clean runs
 - npm test — 384 passed (was 377)
 - npm run check — PASS
 - npm run build — PASS
---

## Prompt

add the raw output logging on failed runs

## Response snapshot

Deferred twice as a privacy decision rather than a code one; asked for, so
built — with the narrowing made structural instead of promised in a comment.

**Where it goes, and why not the logs.** `lib/obs/log.ts` rule 2 already says a
log line never carries generated copy: the run id is the join key and the
database holds the content. That rule is right, and it was being followed — the
gap was that nothing in the database held THIS content either, so the reason a
pack failed could not be checked against what the model actually said. Hence
`ai_run_logs.output_snippet`, behind the same RLS as the rest of the workspace's
rows, and nothing new on stdout.

**The ordering that shaped the design.** `runGeneration` closes a run as
`succeeded` the moment the provider answers; the pack is parsed afterwards. So a
run whose output turns out to be unreadable is already recorded as a success by
the time anyone knows better. It is not one — the founder got nothing for the
cap slot — so `record_run_failure` writes the correction and the sample in a
single call, or neither.

That coupling IS the privacy control. There is no way to store model output here
without also marking that run failed, so this cannot quietly become "keep every
model response" without corrupting the operator's own success metrics. Writing a
snippet is an admission that the run was wasted. Reclassifying costs no cap
slot, because `ai_runs_used_today` counts every status except `refused`.

The rest: 2000 characters, capped in the application AND by a CHECK constraint
so a forgetful caller cannot write a whole pack; reachable only through a
SECURITY DEFINER function, like every other write to a table that has a member
SELECT policy and no insert or update policy; grants stated explicitly for
`anon` as well, because that is the exact bug 0015 exists to fix.

**Redaction, and the risk that is not the obvious one.** Most generation actions
answer questions about the workspace's own product, and that output is already
stored as the workspace's own rows. But `learn` and `campaign` summarise LEAD
records, so their output can carry a real person's email or phone — someone who
never agreed to appear in a diagnostic table, in a product that promises never
to contact a lead automatically. `redactForDiagnosis` strips emails, phone-length
digit runs and anything following bearer/token/key/secret, and it REPLACES rather
than deletes, because the point of the sample is to see where the document
stopped and dropping characters moves everything after them. A phone number goes;
"2026 intake, 280 characters, 95% pass" stays, which is asserted.

**All five paths, not just the pack.** `UnparseableOutputError` is thrown from
research, analyze, growth analyze and learn summary as well, each the same
"provider answered, parse failed" shape. Wiring only the pack would have left
the next unreadable analysis exactly as undiagnosable as the pack was.

**Verified against a real database rather than reasoned about.** A migration
that does not apply breaks a deploy, so `supabase db reset` was run to prove
0018 applies from scratch, and the six integration cases assert the reach of the
write: a non-member is refused and nothing is written, a stranger cannot read
the snippet knowing the run id, 5000 characters truncate to 2000, a null snippet
stays null, an unknown run id is refused, and the token counts from the earlier
successful close survive.

The first integration run after `db reset` failed four files with "Could not
reach the test database" — the actionable error added in 0049 doing its job
while Kong and GoTrue were still settling. Re-run warm: 126/126, twice.

## Follow-ups

- This is what ends the guessing about the original report. The next unreadable
  pack stores its own evidence, so the reason can be checked against the output
  instead of two causes being fixed on hypothesis as in 0050 and 0052.
- No sweeper deletes old snippets; they cascade with the workspace. The
  migration names the query if retention is wanted: `output_snippet is not null
  and created_at < now() - interval '30 days'`.
- `redactForDiagnosis` is shape-based, not semantic. It will not catch a name, a
  postal address or an account number written in prose. It is a floor under a
  2000-character diagnostic sample, not a substitute for the decision that the
  sample is worth keeping at all.
