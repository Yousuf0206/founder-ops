---
id: 0040
title: Publish withheld gate for unaudited networks
stage: green
date: 2026-11-28
surface: agent
model: claude-opus-5
feature: 007-video-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["connectors", "honest-absence", "app-review", "youtube", "tiktok", "feature-gate", "multi-tenant"]
links:
  spec: specs/007-video-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - lib/connectors/registry.ts
 - lib/growth/pack.ts
 - lib/publish/execute.ts
 - app/(growth)/publish/page.tsx
 - app/(growth)/publish/publish-post.tsx
 - app/(growth)/results/page.tsx
 - app/(growth)/results/pack-post.tsx
 - app/(ops)/settings/connections/page.tsx
 - app/api/health/route.ts
 - tests/unit/publish-withheld.test.ts
 - env.example
 - docs/connectors.md
tests:
 - tests/unit/publish-withheld.test.ts — 17 new tests, all passing
 - npx vitest run — 338 passed (was 321), 0 failed, 120 skipped
 - npx tsc --noEmit — clean
 - npm run build — succeeds
 - npm run check:publish-guards — 152 files clean
 - npm run check:public-env — clean
---

## Prompt

ok, continue with the building of step 4's gate

(Step 4 of a staged rollout plan: ship now with copy everywhere plus X and LinkedIn
publishing, with TikTok and YouTube publish gated off until their audits clear.)

## Response snapshot

Built `PUBLISH_WITHHELD` — a comma-separated env list of platforms whose publishing is
withheld on a deployment while the connector itself stays present.

**Why a gate and not a revert.** TikTok and YouTube both force an unaudited app's posts
private. TikTok names it in an error code; YouTube returns 200 with a real video id and a
watch URL only the channel owner can open. Shipping either to a user means reporting a
success they cannot find — the exact failure 006's honest-absence section and the 7.0.0
self-audit exist to prevent. Deleting the connectors would also prevent it and would be
worse: the code is correct, the tests pass, and all of it would have to come back.

**The seam already existed.** `isPublishablePlatform()` in `lib/growth/pack.ts` was already
the single gate every screen and the publish action read — one expression, documented as the
reason "Instagram is draft-only" cannot be true in the UI and false in the data. It became
`hasLiveConnector(platform) && !isPublishWithheld(platform)`, and the Publish screen, the
Results screen and `publish/actions.ts` all inherited the behaviour without touching their
logic. No parallel concept was added.

**Courtesy and guarantee, kept as a pair.** The screens hide Approve and Publish, which is
the courtesy. `publishVia()` in `lib/publish/execute.ts` — the one path to a platform write,
enforced by `check-publish-guards.mjs` — now refuses a withheld platform before spending a
token, which is the guarantee. That matters for the paths the UI cannot cover: a job enqueued
before the flag flipped, an auto-mode rule, or a scheduled post whose cron run lands after.
Thrown as `misconfigured`, not `rejected`, because it is our side and an env var fixes it.

**Reason text, written once.** `publishWithheldReason()` follows `mediaRequirementReason()`'s
shape exactly — per-platform sentence, null when not applicable — so the badge, the card and
the connector's refusal cannot drift into three near-misses. YouTube's and TikTok's name the
private-post trap specifically, because "pending approval" tells a founder nothing about what
to expect. Every reason points at copy, which 005 made the default outcome.

**A string that would have become a lie.** The Results card said "Copy only — no publish
connector for this network" whenever `publishable` was false. For a withheld platform the
connector is right there, so the card now distinguishes the two: "Copy only — awaiting
youtube approval". Same for the Publish screen's badge.

**Deliberate choice: connecting stays allowed.** A withheld row shows *publishing withheld*
and a **Connect anyway** button rather than hiding it. Hiding it would mean every owner has
to return and connect on the day the audit clears, and would hide a connector worth testing
with one's own account. Flagged to the user as a decision they can flip.

`/api/health` reports `publish.withheld`, because `publish.youtube: true` and withheld are
both true at once — keys set, deliberately off — and without the line an owner reading the
endpoint would conclude YouTube was live.

Verified no client component imports `lib/growth/pack` or `lib/connectors/registry`, so the
env is always read server-side and reaches the client as props. A client-side read would have
returned undefined and failed open in the UI.

## Outcome

- ✅ Impact: An unaudited network can now be shipped as copy-only by configuration instead of
  by reverting code, closing the gap where YouTube would have reported success on a video
  nobody could see. Clearing one name from an env var is the whole release for that network.
- 🧪 Tests: 17 new tests (env parsing, the gate, the reason text, connector-still-present);
  338 pass overall, up from 321; typecheck clean; `npm run build` succeeds; both guard
  scripts clean. The 8 failing integration files need a live Supabase and failed identically
  before this change.
- 📁 Files: 12 changed, 1 added (`tests/unit/publish-withheld.test.ts`).
- 🔁 Next prompts: Set `PUBLISH_WITHHELD=youtube,tiktok` on Vercel Production before any
  non-owner user connects; leave it unset while running the proof walk, which has to publish.
- 🧠 Reflection: The good version of this was almost entirely a one-line change, because 006
  had already built the seam and documented why it was one. The work was finding it rather
  than writing it — and noticing that one existing UI string would have silently become false.

## Evaluation notes (flywheel)

- Failure modes observed: Inserted the new `## 0c` doc section before `## 0b` by anchoring on
  the wrong heading; caught by re-reading the heading list and reordered. Also added a
  `publishWithheldReason()` call to `results/page.tsx` before its import — caught by typecheck,
  which is the cheap place to catch it.
- Graders run and results (PASS/FAIL): unit PASS (338); typecheck PASS; build PASS;
  check:publish-guards PASS; check:public-env PASS; integration SKIPPED (no database).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): A test that asserts `publishVia` refuses a
  withheld platform. It needs the admin Supabase client mocked, which is why this change
  pins the gate at the `isPublishablePlatform` seam and the reason text instead; the
  execute-path throw is currently covered by reading, not by a test.
  **Done in [0041](0041-execute-path-withheld-test.green.prompt.md)** — and the mutation
  check there found that one of its first assertions passed with the guard deleted.
