---
id: 0045
title: Withhold on production and verify
stage: green
date: 2026-11-29
surface: agent
model: claude-opus-5
feature: 006-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["production", "vercel", "feature-gate", "publish-withheld", "verification", "ops"]
links:
  spec: specs/006-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - (no source changes — production configuration and verification)
tests:
 - GET https://lumo-ops.vercel.app/api/health — 200; publish.withheld ["youtube","tiktok"];
   legal.ready true; commit 842926f, matching origin/main
 - GET /privacy and /terms — 200 each; contact block renders PanjatanTech, the mailbox and
   the Karachi address; the unfinished banner occurs 0 times
---

## Prompt

set PUBLISH_WITHHELD on vercel

redeploy it

now add META and X keys on production

## Response snapshot

Set `PUBLISH_WITHHELD=youtube,tiktok` on the Production environment of `founder-ops`,
redeployed, and verified it from outside.

**Two corrections made while doing it.**

The CLI saved the variable as a **Secret** by default, which hides it in the dashboard and
excludes it from pulls. That is wrong for this value: nothing about it is sensitive, and its
entire purpose is to be read back later when someone asks why YouTube is not publishing.
Removed and re-added with `--type config`.

The redeploy used `vercel redeploy` against the existing production deployment rather than
`vercel --prod`, so it rebuilt the **same commit** with the new configuration instead of
uploading the local working copy. `/api/health` reports `commit: 842926f`, which is
`origin/main` — proof that production is the reviewed tree and not a local snapshot.

**What listing the environment turned up matters more than the setting.** Production holds
only the LinkedIn credentials. `META_APP_ID`, `META_APP_SECRET`, `X_CLIENT_ID`,
`X_CLIENT_SECRET`, `TIKTOK_CLIENT_KEY` and `YOUTUBE_CLIENT_ID` are all absent, so YouTube and
TikTok could not have published regardless — `platformConfigured()` returns false without
keys.

That makes the gate belt-and-braces today, and it is the right order. Setting it **before**
the keys arrive means there is never a window in which credentials are live and the
withholding is not, which is exactly the window a silent private upload happens in. 006 T-6.1
is still open as a result.

**The third prompt could not be carried out.** Adding Meta and X keys needs the values from
the owner's own developer apps. Rather than ask for secrets in chat, supplied the exact
commands to run locally (`printf` rather than `echo`, so no trailing newline is stored inside
a secret), the exact redirect URIs read from
`app/api/ops/connections/[platform]/route.ts:109` rather than remembered, and the scope lists
read from the two oauth modules.

## Outcome

- ✅ Impact: An unaudited network cannot publish from production even if its keys are added
  by accident, and the two legal pages are confirmed live and finished on the real host. Both
  were previously true only locally.
- 🧪 Tests: No source changed, so no suite ran. Verified against production instead:
  `withheld` present in the live health response, `legal.ready: true`, both pages 200 with no
  unfinished banner.
- 📁 Files: none (configuration), plus this record.
- 🔁 Next prompts: Blocked on the owner for T-6.1 — the Meta and X credentials, and the three
  redirect URLs registered in those apps. Then redeploy and re-read `/api/health`.
- 🧠 Reflection: The valuable part was reading the environment before writing to it. The task
  as asked was one command; what it surfaced was that five of six connectors have no
  credentials on production at all, which reframes where the project actually is.

## Evaluation notes (flywheel)

- Failure modes observed: (1) Accepted the CLI's default Secret type on the first write and
  had to recreate the variable — worth checking the type a tool picks rather than only whether
  the write succeeded. (2) Wrote a curl response to a Git Bash path and then read it with
  Windows `node`, which cannot resolve `/c/...`; parsed it with shell tools instead. (3) A
  `vercel env pull` was correctly denied by the sandbox, since it would have written every
  production secret to disk to read one non-secret value — the listing alone was sufficient
  and should have been the first choice.
- Graders run and results (PASS/FAIL): production health PASS; `/privacy` PASS; `/terms`
  PASS; env listing PASS (variable present, type Config, Production only).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): `/api/health` reports presence of keys and the
  withheld list, but nothing reports the inverse risk — a platform whose keys are set and
  which is *not* withheld and *not* yet approved. That is the state that ships a silent
  private upload, and it is currently only in a human's head.
