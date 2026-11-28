---
id: 0039
title: YouTube audit gap and TikTok deferral
stage: green
date: 2026-11-28
surface: agent
model: claude-opus-5
feature: 007-video-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["connectors", "youtube", "x", "tiktok", "honest-absence", "production-proof", "app-review"]
links:
  spec: specs/007-video-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - app/(ops)/settings/connections/page.tsx
 - lib/connectors/youtube/publish.ts
 - docs/connectors.md
 - docs/production-proof.md
 - specs/006-networks/tasks.md
 - specs/007-video-networks/tasks.md
tests:
 - npx tsc --noEmit — clean
 - npx vitest run — 321 passed, 0 failed, 120 skipped (8 integration FILES fail on
   AuthRetryableFetchError with no local Supabase; confirmed identical on a stashed tree)
 - npm run check:public-env — no secrets carry NEXT_PUBLIC_
 - npm run check:publish-guards — 152 files clean
---

## Prompt

Ok, do as per your suggestions.

(Following an explainer on registering developer apps for YouTube, Instagram, X and TikTok
for a multi-user app, which ended with three suggested follow-ups and one offer.)

## Response snapshot

Applied the three follow-ups that live in code and docs, and the earlier offer to mark
TikTok deferred. Two needed the owner's own accounts and were left as tasks rather than
guessed at.

**1. The YouTube private-until-audited gap (the real defect).** A YouTube API project that
has not passed Google's *compliance audit* — separate from OAuth consent-screen verification —
has every upload forced to private, and the API does not report it: 200, a real video id, a
watch URL only the channel owner can open. `lib/connectors/youtube/publish.ts` asks for
`privacyStatus: "public"` and gets silently overridden. The connections page warned about
exactly this for TikTok and said nothing for YouTube, so under 006 Phase 5's honest-absence
rule it was a defect, not a documentation gap. Fixed in three places: the `PLATFORM_CAVEATS`
entry, a comment at the `privacyStatus` call site explaining why no flag can detect it, and
`docs/connectors.md`.

**2. The YouTube quota was asserted and is unknown.** `docs/connectors.md` claimed 100
uploads a day. The long-standing documented cost is 1,600 units against a 10,000-unit pool,
which is about 6; several 2026 write-ups claim uploads moved to a separate 100-a-day bucket.
Replaced the assertion with both numbers, the instruction to read it from the Cloud Console,
and the point that actually matters for a multi-user app: the quota is **per API project**,
shared by every workspace, so it is the ceiling on what scheduled video can promise. Added
as T-7.11 for the owner.

**3. X is no longer "a paid tier".** Legacy Basic/Pro are reported closed to new signups and
access is metered per post — roughly $0.015, roughly $0.20 when the post carries a link.
This product posts links, so the common case is the expensive one and the bill is ours.
Corrected the caveat string and the doc, and added T-6.1a to 006 Phase 6 as a blocker that
must be settled *before* T-6.7, because its answer can revert X to copy-only.

**4. TikTok deferred, per the 2026-11-28 scope decision.** No code change needed —
`platformConfigured("tiktok")` is already false without keys and the row shows its hint
(T-1.5). Added a `[-]` **deferred** status to 007's vocabulary, split Phase 7 into YouTube /
Cross-network / Deferred blocks, and stated the consequence plainly: the phase can no longer
be closed, only closed per network. 006 Phase 6 needed no deferral — it has no TikTok tasks
— only a scope note that Facebook is not optional there, because an Instagram professional
account is only reachable through a Page.

**5. `docs/connectors.md` § 0b, new.** The file described connecting accounts *you* control;
the question was about customers. Added the review gates per platform (Meta App Review +
Business Verification, TikTok audit, YouTube's two gates, X none), and the distinction that
drives capacity: YouTube quota and X billing are **per app, shared across all users**, while
Instagram's 100/24h and TikTok's ~15/day are per end user.

**6. `docs/production-proof.md` rewritten for four networks** (14 substitutions). TikTok
steps struck to `(deferred)` rather than deleted, so the walk survives TikTok being picked
up. Step 0 gained the YouTube "a private video is a pass" warning and the X cost check. The
closing section gained what a finished walk does **not** entitle you to say — chiefly that
nothing in it proves a stranger can connect.

Left for the owner, not guessable: reading the real quota from Cloud Console (T-7.11) and
confirming X's current rates (T-6.1a).

## Outcome

- ✅ Impact: One real defect fixed (YouTube's silent privacy override, previously
  undocumented and user-visible as a bug), two asserted-but-wrong facts corrected, the
  TikTok deferral made legible in both task files and the walk, and the multi-user review
  gates documented for the first time.
- 🧪 Tests: typecheck clean; 321 unit tests pass, 0 fail; both guard scripts clean. The 8
  integration files that fail need a live Supabase and fail identically on a stashed tree.
- 📁 Files: 6 changed, +237/−70. No new source files; `docs/connectors.md` and
  `docs/production-proof.md` already existed.
- 🔁 Next prompts: Start the Meta App Review paperwork (longest queue, blocks on documents
  not code); audit the Results card's privacy default against TikTok's audit criteria before
  submitting that one.
- 🧠 Reflection: The valuable find was not in the code — it was that two of this repo's own
  documented facts had expired. Platform terms drift monthly while the connector code stays
  correct, which argues for dated claims in `docs/connectors.md` rather than bare assertions.

## Evaluation notes (flywheel)

- Failure modes observed: A `python - <<'PYEOF'` heredoc with a long multi-line payload
  failed at the bash level ("unexpected EOF"); writing the script to the scratchpad and
  running it with `python -I` worked. Worth preferring for any patch script over ~40 lines.
- Graders run and results (PASS/FAIL): typecheck PASS; unit tests PASS; check:public-env
  PASS; check:publish-guards PASS; integration SKIPPED (no database).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Date every platform claim in
  `docs/connectors.md` ("as of 2026-11-28") so the next reader knows what to re-verify
  instead of trusting it.
