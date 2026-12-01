---
id: 0052
title: Forgive The Shapes A Model Returns
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["growth-pack","zod","no-angles","005-D-1","live-test-flake"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - lib/growth/pack.ts (normalizeAngleInput, withoutBadOptionals, hashtag shapes)
 - tests/unit/pack-parse.test.ts (+7 cases)
 - tests/live/pack-truncation.live.test.ts (made non-flaky)
tests:
 - npm test — 377 passed (was 370)
 - coercion reverted on purpose — 3 of the 7 new cases fail, then pass once restored
 - LIVE_AI=1 npx vitest run --project live — 3 passed; truncation found at ceiling 1350,
   3589 bytes, 2 angles and 8 posts salvaged across all six platforms
 - npx vitest run --project live (no flag) — 3 skipped
 - npm run check — PASS
 - npm run build — PASS
---

## Prompt

fix the no_angles coercion too

## Response snapshot

**The angle list gates the whole pack, and it only accepted an object.** Asked
for "2 to 4 distinct strategic angles", a model that has decided an angle is a
sentence returns `"angles": ["Show the work", "Name the cost"]`. Every element
then fails `safeParse`, `angles` is empty, and the pack dies with `no_angles` —
discarding posts that were fine and that each name the angle they came from. A
bare string IS the angle; `hurdle` and `rationale` are commentary the schema
already treats as optional. It becomes `{ angle }` now. Empty and
whitespace-only strings are still refused, so `no_angles` still means something.

**The same defect, one layer down, and it bites posts too.** `z.string()
.default("")` fills a key that is ABSENT — not one that is `null`. A model with
nothing to say for an optional field writes `null` rather than omitting it,
`null` is not a string, so the default never applies, `safeParse` fails, and the
entire element is discarded over a field that was optional to begin with.
`withoutBadOptionals` deletes such a key so the default takes over, and it is
applied ONLY to fields that have one: a post with no `topic` still drops, which
is pinned by a test. Two smaller shapes went the same way — `hashtags` returned
as one line (`"#edtech #studytips"`) and a list with a stray `null` in it, each
of which previously cost the whole post.

This is 005 D-1 extended to the list that gates everything, rather than a new
policy: keep what is usable, fail only when what survives is not a pack.

**The new tests were checked for being vacuous.** With the coercion reverted,
3 of the 7 fail — including the bare-sentence case — and pass again once it is
restored. A test that passes before the fix proves nothing about it.

**A correction to 0051's live test, which was flaky and would have shipped that
way.** Two runs failed for reasons that were not regressions: once the model
returned 1332 bytes where it had returned 3866 at the same ceiling, having spent
more of the budget reasoning, so fewer than five posts survived and the floor
correctly refused the pack; once it finished inside every ceiling tried. A
complete answer measures 1266–1635 output tokens and the truncation window moves
between runs.

So the candidates narrowed to 1200/1350/1450, and — the part that matters — the
test no longer fails when it cannot force a truncation. Whether the model
finishes inside a ceiling is its business, and a live test that goes red because
the model was concise is a false alarm for whoever runs it next. The salvage
behaviour stays pinned deterministically in the unit tests. A provider rate
limit is now reported rather than failing, since the 81ms failure seen during
this work was exactly that and not a parser bug.

## Follow-ups

- This is the SECOND plausible cause fixed without knowing which one actually
  hit the reported run. `no_angles` is real and is fixed; the null-optional
  change is the likeliest cover for `too_few_posts`. The log line
  `growth.pack unreadable (<reason>)` is still the only thing that settles it,
  and fixing on hypothesis is how a parser accumulates defensive code nobody
  can justify later.
- Storing the first ~2KB of raw output on a failed run would end this guessing.
  Still not done: it puts model output carrying the user's own content into a
  table, which is a privacy decision rather than a code one.
