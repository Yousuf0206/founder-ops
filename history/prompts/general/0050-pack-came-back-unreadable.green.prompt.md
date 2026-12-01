---
id: 0050
title: Pack Came Back Unreadable
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["growth-pack","ai-provider","truncation","prompt-drift","005-D-1"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - lib/growth/pack.ts (salvage pass; platform list derived from PACK_PLATFORMS)
 - lib/ai/provider.ts (opt-in AI_MAX_OUTPUT_TOKENS)
 - tests/unit/pack-parse.test.ts (+6 cases)
tests:
 - npm run check:public-env — PASS
 - npm run check:publish-guards — PASS (162 files)
 - npm run check:tokens — PASS (24 tokens)
 - npm run typecheck — PASS
 - npm test — 370 passed (was 364)
 - npm run build — PASS (46 static pages)
 - NOT run: a live generation. No pack was produced end to end; see Follow-ups.
---

## Prompt

The pack came back unreadable. The failed run was logged — try again.

## Response snapshot

The message is the app's own error text, verbatim from `UnparseablePackError`
(`lib/growth/pack.ts:158`), so this was a product failure report rather than an
instruction.

**The advice in that sentence could not work.** "Try again" is the right answer
to a model that wobbled at the edge of a shape — the 2026-11-15 failure that
005 D-1 was written for. It is the wrong answer to a provider that stopped at
its output ceiling, because the retry hits the same ceiling in the same place.

Three defects on that path.

**1. A truncated pack discarded the posts that had arrived whole.** The reader
is element-by-element precisely so one malformed post does not cost the pack —
but that only ran after `JSON.parse` succeeded. A response cut off mid-array
does not parse as a document, so the forgiving reader never ran and eight
complete posts in front of the cut went with the ninth. A pack asks for 6–12
and needs 5, so what is salvageable is usually a whole pack. `salvageArray`
now extracts the complete objects before giving up. Written as a scanner
tracking string state and escapes, not a regex: post bodies contain braces,
brackets and escaped quotes, and a regex cannot tell a `}` inside a string from
the one that closes an object.

**2. The brief contradicted itself — stale since 007.** `PACK_PLATFORMS` gained
`tiktok` and `youtube`, and so did the "Platforms and their briefs" block the
model is handed. The line naming the allowed values for the `platform` field
kept its original four. So the model was briefed on six networks, told to write
at least one post for every platform it was given, and then told the field may
only hold one of four — two of which it had just been briefed on. Derived from
the constant now, with a test that fails if the list is typed out again.

**3. No `max_tokens` was ever sent.** Every generation in the product ran at
whatever the provider defaults to: generous on OpenRouter and Groq, small on a
local llama.cpp server, and the longest output here is this pack.

Made opt-in and absent by default (`AI_MAX_OUTPUT_TOKENS`) on purpose. The model
is chosen by environment, so `lib/ai/provider.ts` cannot know its ceiling, and
sending one a model does not have is a 400 from some providers — which would
turn one broken feature into no working generation at all. A non-numeric or
non-positive value is warned about and ignored rather than thrown: a typo in an
optional tuning variable must not take generation down.

A recovered pack now logs `growth.pack: recovered N post(s) from a truncated
response`, because a salvage that happens every run is an output-ceiling problem
and the fix is the variable or a shorter ask, not a retry.

## Follow-ups

- The reason for the reported run was never established. The failure is logged
  with `console.error` only — `ai_run_logs` keeps status, model, tokens and
  error, never the model's raw output — so there is no row to read after the
  fact. The line to look for in the server output is
  `growth.pack unreadable (invalid_json|truncated|no_angles|too_few_posts)`
  with the counts beside it. These fixes cover `truncated` and the prompt
  contradiction; `no_angles` on a document that parsed cleanly would be a
  different problem.
- Verified by unit tests and the build, not by a successful pack. No generation
  was run against a live provider in this session.
- Worth considering: store the first ~2KB of raw output on a failed run, so the
  next "unreadable" is diagnosable without asking the founder to reproduce it.
  Not done here — it puts model output carrying the user's own content into a
  table, which is a privacy decision rather than a code one.
