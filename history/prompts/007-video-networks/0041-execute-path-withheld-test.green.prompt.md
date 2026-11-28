---
id: 0041
title: Execute path withheld test
stage: green
date: 2026-11-28
surface: agent
model: claude-opus-5
feature: 007-video-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["tests", "mutation-testing", "publish", "feature-gate", "youtube", "tiktok"]
links:
  spec: specs/007-video-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - tests/unit/publish-execute-withheld.test.ts
 - history/prompts/007-video-networks/0040-publish-withheld-gate.green.prompt.md
tests:
 - tests/unit/publish-execute-withheld.test.ts — 9 new tests, all passing
 - mutation check — guard deleted from publishVia: 6 of 9 fail, the 3 non-withheld cases
   correctly stay green; guard restored: 9 of 9 pass
 - npx vitest run — 347 passed (was 338), 0 failed, 120 skipped
 - npx tsc --noEmit — clean
 - npm run check:publish-guards — 152 files clean
---

## Prompt

add the execute path test

(Closing the gap named in PHR 0040: the `publishVia()` refusal of a withheld platform was
covered by reading, not by a test.)

## Response snapshot

Added `tests/unit/publish-execute-withheld.test.ts` — 9 tests driving the real
`executePublishJob()` with the Supabase admin client, the email notifier and the two
connectors mocked.

**What is deliberately NOT mocked: token sealing.** The withheld guard sits inside
`publishVia()`, which runs after `freshAccessToken()`, so a test that mocked
`lib/connectors/tokens` would prove the guard is reachable only through a fake. Instead the
account row carries a genuinely encrypted token, sealed with a random 32-byte key passed
explicitly to `encryptToken()` while the same key is stubbed into `CONNECTOR_TOKEN_KEY`. The
job therefore reaches the guard the way a live cron run does. `expires_at: null` keeps it out
of the refresh branch, so no test ever wants the network.

**The assertion that carries the weight** is `expect(publishToYouTube).not.toHaveBeenCalled()`
— proof that nothing left the machine — not the returned message.

**The mutation check is the actual finding.** With the guard deleted from `publishVia()`, the
first version of this file failed only 4 of 6 withheld tests. Two passed with the guard gone:

- *"closes the job as not published"* — because an unmocked connector returns `undefined`,
  reading `receipt.externalId` throws a TypeError, and the job closes as failed for a
  completely unrelated reason. Asserting `p_published: false` could not tell the two apart.
- *"does not blame the account"* — true for any failure that is not a credential problem, so
  it was never tied to the guard at all.

Both were strengthened to assert the recorded message equals `publishWithheldReason(...)`,
which is the one thing only the guard produces. Re-running the mutation check then gave 6 of
6 red with the guard removed and 9 of 9 green with it restored, which is what makes the file
worth having. Comments in both tests record why the weaker assertion was not enough, so the
next person does not quietly relax them.

Three tests cover the narrow scope rather than the refusal — publishing succeeds when nothing
is withheld, withholding YouTube does not withhold LinkedIn, and a second name in the list is
honoured as well as the first. These correctly stayed green through the mutation, since
removing the guard cannot affect a platform that was never withheld.

Also linked the superseded note in PHR 0040 to this record rather than editing its claim away.

## Outcome

- ✅ Impact: The guarantee half of the withheld gate is now tested rather than reasoned
  about, and the test is verified to fail when the guard is removed. The paths it protects —
  a job enqueued before the flag flipped, an auto-mode rule, a scheduled run landing after —
  have no UI to hide a button, so this is the only thing standing between them and a post
  nobody can see.
- 🧪 Tests: 9 added; 347 pass overall, up from 338; typecheck clean; publish guards clean.
  Mutation-verified in both directions. The 8 failing integration files still need a live
  Supabase and are unchanged.
- 📁 Files: 1 added, 1 edited (the PHR cross-link).
- 🔁 Next prompts: Nothing outstanding on the gate. Back to the owner items — Meta Business
  Verification, the privacy policy and terms pages, and reading YouTube's real quota.
- 🧠 Reflection: Writing the test was routine; deleting the guard to see the test fail was
  the part that paid. Two of six assertions were passing for the wrong reason, and both would
  have read as perfectly reasonable coverage in review. Worth doing on any test whose whole
  job is to prove a refusal.

## Evaluation notes (flywheel)

- Failure modes observed: Used `require("@/lib/connectors/tokens")` inside a helper to defer
  the import past `vi.stubEnv`; Vitest's ESM runner does not resolve the `@` alias through
  `require`, so all 9 tests errored. Fixed by importing statically and passing the key
  explicitly, which also removed the ordering dependency the lazy import existed to dodge.
- Graders run and results (PASS/FAIL): new file PASS (9); mutation check PASS (6 red without
  the guard, 9 green with it); full unit suite PASS (347); typecheck PASS;
  check:publish-guards PASS; integration SKIPPED (no database).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Apply the same delete-the-guard check to the
  other refusals that matter — `InstagramMediaRequiredError` and `YouTubeVideoRequiredError`
  both have tests asserting a throw, and neither has been shown to fail without its guard.
