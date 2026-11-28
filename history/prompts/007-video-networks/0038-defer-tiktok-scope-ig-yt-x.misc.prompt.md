---
id: 0038
title: Defer TikTok, scope proof to Instagram, YouTube, X
stage: misc
date: 2026-11-28
surface: agent
model: claude-opus-5
feature: 007-video-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["scope", "production-proof", "connectors", "tiktok", "instagram", "youtube", "x"]
links:
  spec: specs/007-video-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/007-video-networks/0038-defer-tiktok-scope-ig-yt-x.misc.prompt.md
tests:
 - none (scope discussion; no code changed)
---

## Prompt

Not going to work on tiktok right now but will work on instagram, youtube, X initially

(Preceding prompt in the same session: "how many phases are left?")

## Response snapshot

Answered that one phase remains on the active spec — 007 Phase 7, production proof, 0 of 10
done — plus 006 Phase 6 (T-6.1…T-6.9) carried over, and three 005 items (NFR-01, R3, the
D-1 `UnparseablePackError` follow-up). Phases 1–6 of 007 are `[~]` code complete, nothing
`[x]` verified.

On deferring TikTok: no code change is needed. `platformConfigured()` in
`lib/connectors/configured.ts` returns false when `TIKTOK_CLIENT_KEY` is absent, and the
connections page shows the row with `configurationHint()` instead of hiding it, which is the
007 T-1.5 design. `PACK_PLATFORMS` stays all six, so a pack still writes TikTok copy — the
scripts are the deliverable there, not the publish.

Scoped the remaining owner work to Instagram, YouTube and X:

- Instagram drags Facebook along by necessity — one Meta app (`META_APP_ID`,
  `META_APP_SECRET`), and the IG account must be professional and linked to a Page the
  connecting user manages. So 006 T-6.2 and T-6.5 (Facebook connect + publish) come nearly
  free once the Page exists.
- X needs `X_CLIENT_ID`/`X_CLIENT_SECRET`, PKCE, the `offline.access` scope, and a **paid
  tier** — the free tier authenticates and then 403s on POST /2/tweets.
- YouTube needs `YOUTUBE_CLIENT_ID`/`YOUTUBE_CLIENT_SECRET`, the Data API v3 enabled, the
  owner added as a test user until the consent screen is verified, and a public video URL
  under 128 MB.

Deferred with TikTok: 007 T-7.2, T-7.4, T-7.8, and the TikTok halves of T-7.6 and T-7.7.
Neither 006 Phase 6 nor 007 Phase 7 can be closed outright while TikTok is deferred; they
can be closed per-network.

## Outcome

- ✅ Impact: Scope for the production-proof sitting narrowed from five logins to four
  (Instagram, Facebook-by-necessity, X, YouTube). No code or spec files edited.
- 🧪 Tests: None run — no code changed.
- 📁 Files: This PHR only.
- 🔁 Next prompts: Split 007 Phase 7 and 006 Phase 6 into per-network blocks with TikTok
  marked deferred rather than open, so the checklists stop implying a blocked sitting.
- 🧠 Reflection: The three chosen networks each need something external before any code can
  be proved — a linked professional IG account, an X paid tier, a public video under 128 MB.
  X's paid tier is the one that can stop the walk outright.

## Evaluation notes (flywheel)

- Failure modes observed: None. The question "how many phases are left?" needed repo
  grounding rather than recall; the answer came from `specs/*/tasks.md` checkbox state.
- Graders run and results (PASS/FAIL): N/A
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Record per-network proof state in the task files
  so "how many phases are left" is answerable without reading six files.
