---
id: 0056
title: Full Verify And Junk File Cleanup
stage: misc
date: 2026-12-02
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["validation","integration","docker-desktop","housekeeping","port-conflict"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - "' (deleted — empty, accidentally committed in 71936af)"
 - "isPlaceholder(values[required.field])) (deleted — empty, accidentally committed in 842926f)"
 - "../0){chunks.push(buf.slice(0 (deleted — empty, outside the repo)"
 - "../0)c.push(b.slice(0 (deleted — empty, outside the repo)"
tests:
 - npm run check — PASS (public-env, publish-guards, 162 files; tokens, 24 declared; typecheck; 384 unit tests)
 - npm run test:integration — first run 129/130, one gateway 502 on a cold stack
 - tests/integration/publish-path.test.ts alone — 15 passed
 - npm run test:integration — rerun 130/130, 23.2s
---

## Prompt

validate first

(then) npm run test:integration / verify and yes, delete the junk files

## Response snapshot

**`npm run check` was clean from the start**, on a clean tree at 4e27b49:
public-env, publish-guards (162 files, publishing only via
`lib/publish/execute.ts`), tokens (24 declared), `tsc --noEmit`, and 384 unit
tests across 27 files in about 10s.

**Four empty junk files, and two of them were tracked.** The names are fragments
of JavaScript — `0){chunks.push(buf.slice(0` and `0)c.push(b.slice(0` in
`D:\lumo-ops`, a bare `'` and `isPlaceholder(values[required.field]))` inside
the repo — all created by broken shell quoting, all zero bytes. `git status`
was clean not because they were ignored but because `'` and
`isPlaceholder(values[required.field]))` had been **committed**, in 71936af and
842926f. `git rm` staged both removals; the two outside the repo were plain
deletes. The removals are staged, not committed.

**Three things stood between `test:integration` and a database.** Docker Desktop
was not running, so `supabase status` could not be read — launched it and waited
for the engine (29.9.3). Then another project's stack, `insightvault`, had
auto-started with Docker and held 54321/54322/54324; on the user's instruction
it was stopped and left down (its data is backed up to its own docker volume, so
`supabase start --project-id insightvault` brings it back). Then `supabase
start` rolled back because `storage` and `studio` never became healthy —
`studio` is a Next.js container and `storage` was unhealthy for insightvault
too, so it reads as a host-level problem, not this project's. The integration
suite touches neither: `grep -rl storage tests/integration lib` finds nothing.
Starting with `-x studio,storage,imgproxy,vector,logflare,edge-runtime,mailpit`
brought the stack up.

**One failure on the first run, and it was transport.** `finish_publish_job`
came back with `An invalid response was received from the upstream server` —
Kong's 502 text, not a Postgres error, and not `PGRST202` as a signature
mismatch would be. The same RPC with three arguments had succeeded two tests
earlier in the same file. The file alone passed 15/15, and the full suite passed
130/130 on rerun. This is the cold-start behaviour PHR 0055 measured and
documented: this host drops simultaneous connections to the local gateway for a
while after a container restart. The readiness gate opened after 1.7–2.8s on
these runs, which is a warm-stack number — the gate saw a settled stack while
Kong still had not settled under nine files of load.

## Outcome

- ✅ Impact: `npm run check` and the 130-test integration suite both verified green; four empty junk files gone, two of them unstaged from git history going forward.
- 🧪 Tests: 384 unit + 130 integration passing. One flake, identified as transport and not reproduced.
- 📁 Files: four deletions, no source changes.
- 🔁 Next prompts: commit the two staged deletions; decide whether the readiness gate should also require Kong to carry concurrent load, not just answer.
- 🧠 Reflection: a clean `git status` is not evidence a file belongs to the project — these two had been committed, which is exactly why they survived.

## Evaluation notes (flywheel)

- Failure modes observed: Kong 502 under cold-stack parallel load (PHR 0055's known host limit, in a form that gate did not catch); `supabase start` rolling the whole stack back for two services the suite does not use.
- Graders run and results (PASS/FAIL): check PASS; test:integration FAIL then PASS on rerun; single-file PASS.
- Prompt variant (if applicable): none
- Next experiment (smallest change to try): have the readiness gate fire a small burst of parallel PostgREST requests rather than sequential probes, so it measures the capacity the suite actually needs.

## Follow-ups

- The two `git rm`s are staged and uncommitted — the tree is no longer clean.
- `insightvault`'s Supabase is stopped by request. Restart: `npx supabase stop --project-id lumo-ops` then `supabase start` in that project, or change this project's ports.
- `storage` and `studio` are unhealthy on this host for at least two projects. Worth a look if local Studio is ever wanted; irrelevant to the suite.
