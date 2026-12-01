---
id: 0051
title: Prove The Pack Fix Live
stage: green
date: 2026-12-01
surface: agent
model: claude-opus-5
feature: none
branch: main
user: muhammad.yousuf02
command: (chat request)
labels: ["growth-pack","ai-provider","groq","live-test","truncation","diagnosis-corrected"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - tests/live/pack-truncation.live.test.ts (new — gated live proof)
 - vitest.workspace.ts (third project, "live", never run by default)
 - lib/ai/provider.ts (measured operator guidance on AI_MAX_OUTPUT_TOKENS)
tests:
 - LIVE_AI=1 npx vitest run --project live — 3 passed against openai/gpt-oss-120b
 - npm run test:integration — 120 passed, three consecutive clean runs
 - npm test — 370 passed
 - npm run check — PASS
 - npx vitest run --project live (no flag) — 2 skipped, as designed
---

## Prompt

ok, prove the pack fix in live run. free the insighvault's ports by stoping it.

## Response snapshot

**Proven, and the proof corrected the diagnosis in PHR 0050.**

A healthy live run proves nothing about this fix: a complete JSON response never
enters the salvage path. The failure had to be reproduced on purpose, and
`AI_MAX_OUTPUT_TOKENS` — added in 0050 — is the lever that does it.

With a 1500-token ceiling the provider returned a genuine cut-off document,
ending mid-string:

    "hook": "AI solves steps, you learn concepts",\n      "

`JSON.parse` on the whole thing throws, which is precisely the old code path and
the founder's "The pack came back unreadable". The salvage pass recovered 2
angles and 8 posts covering all six platforms — above the floor of five, so a
usable pack rather than a dead end. Given room to finish, the same prompt
returns 12 posts with `salvaged: false` and `dropped: 0`.

**The correction.** 0050 named truncation the likely cause of the reported
failure. On this deployment it almost certainly was not. Groq validates in JSON
mode, so a generation stopped by `max_tokens` comes back as HTTP 400
`json_validate_failed` with an empty `failed_generation` — there is no partial
document at all. The real pack path passes `jsonMode: true`, so the salvage pass
is **unreachable in this configuration**, and a 400 there surfaces as "The AI
provider did not respond", not "unreadable". The live proof only worked with
JSON mode off, where the partial text does come back — which is what OpenAI and
OpenRouter return natively in JSON mode.

So the fix is correct and worth having, and it is not what broke the reported
run. That leaves `no_angles` or `too_few_posts`: valid JSON whose elements
failed validation. Still unresolved, still needs the log line.

**Two further measured facts**, now in `lib/ai/provider.ts` rather than inferred:

  - `AI_MAX_OUTPUT_TOKENS` set too low is worse than unset on this provider. It
    does not truncate packs; it stops generation with a misleading message. That
    is a hazard introduced by 0050's own addition.
  - At 700 tokens the model returned no content at all — it spends budget
    reasoning before it writes. A full 12-post pack measured 1266–3024 output
    tokens, so a useful floor is thousands, not hundreds.

**The live project.** `tests/live/**/*.live.test.ts` is a third vitest project.
It has to exist for the files to be runnable at all — a path argument is
filtered against the projects' globs, so a file in no project is "no test files
found" — and it is doubly guarded: `npm test` and `npm run test:integration`
name their projects, and the files themselves `skipIf` unless `LIVE_AI=1`. A
bare `vitest run` executes every project, and nothing that spends the operator's
tokens should be reachable by accident. Verified: without the flag, 2 skipped.

**assertOurSchema, outstanding since 0049, is now verified.** 120/120 across
three consecutive runs. The first run after `supabase start --ignore-health-check`
failed five cap and concurrency tests; that was a cold-start artifact, and it was
re-run rather than reporting the first green result.

**Environment.** insightvault's containers hold 54321/54322 and auto-restart with
Docker, so they were stopped with `docker stop` and restored db-first afterwards;
`auth/v1/health` answers 200 again. lumo-ops' stack is stopped with its volume
preserved.

## Follow-ups

- The reported failure's reason is still unknown, and the live run has narrowed
  it rather than settled it: not `truncated` on this provider, and `invalid_json`
  is near-impossible under `response_format: json_object`, which leaves
  `no_angles` and `too_few_posts`. The line to find is
  `growth.pack unreadable (<reason>)` with its counts.
- Worth considering once the reason is known: `packAngleSchema` accepts only an
  object, so a model returning `"angles": ["...", "..."]` loses every angle and
  fails the pack. Coercing a bare string to `{ angle }` is the same forgiveness
  005 D-1 already applies to posts. Not done on speculation.
- The live test's prompt mirrors the real brief rather than importing it —
  `PACK_ROLE` is module-private. It takes its platform list from
  `PACK_PLATFORMS`, so it cannot drift from the schema, but it is not the exact
  production text.
