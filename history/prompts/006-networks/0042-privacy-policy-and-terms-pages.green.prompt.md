---
id: 0042
title: Privacy policy and terms pages
stage: green
date: 2026-11-29
surface: agent
model: claude-opus-5
feature: 006-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["legal", "app-review", "privacy", "terms", "public-pages", "meta", "youtube", "honest-absence"]
links:
  spec: specs/006-networks/spec.md
  ticket: null
  adr: null
  pr: https://github.com/Yousuf0206/founder-ops/pull/7
files:
 - lib/legal/entity.ts
 - app/(legal)/layout.tsx
 - app/(legal)/prose.tsx
 - app/(legal)/privacy/page.tsx
 - app/(legal)/terms/page.tsx
 - app/(auth)/login/page.tsx
 - app/(ops)/layout.tsx
 - app/api/health/route.ts
 - specs/006-networks/tasks.md
 - docs/connectors.md
 - tests/unit/legal-pages.test.ts
tests:
 - tests/unit/legal-pages.test.ts — 16 new tests, all passing
 - npx vitest run — 363 passed (was 347), 0 failed
 - npx tsc --noEmit — clean
 - npm run build — succeeds; /privacy and /terms prerender as static
 - npm run check:publish-guards — 157 files clean
 - npm run check:public-env — clean
---

## Prompt

go ahead with the privacy policy and terms pages

(The first item on the launch list: no such routes existed, and all four platform reviews
refuse to start without both URLs.)

## Response snapshot

Built `/privacy` and `/terms` as a new `(legal)` route group, written from the schema and the
code rather than from a template.

**Three facts were not in the repo**, and all three appear verbatim on pages a reviewer
reads, so they were asked rather than guessed: the entity to name as data controller (a
registered company), the public contact address (one the owner will set up), and the
governing law (Pakistan). The company name and the address were chosen but not yet typed, so
they live as the only two placeholders in `lib/legal/entity.ts` and are *reported* rather than
rendered silently — `legalGaps()` drives a banner on both pages saying the document is
unfinished, and `/api/health` reports `legal.ready: false`. A policy that named
`<registered company name>` while looking finished is exactly the failure these pages exist
to avoid.

**What the pages say was checked, claim by claim**, against `supabase/migrations` for the data
inventory, `lib/email/notify.ts` for the one outbound path, `lib/analyze/fetch.ts` for the
crawler's identity and its robots.txt check, `lib/connectors/tokens.ts` for the sealing, and a
grep for analytics SDKs that found none — so "no analytics, no advertising, no tracking
cookie" is an observation, not a hope.

**Two things the policy admits rather than omits**, because a reviewer who finds the gap
unaided stops believing the rest of the page:

- Lead name, email and message are sent to the model provider for classification
  (`lib/leads/ingest.ts`). That is a third party's personal data leaving for a sub-processor,
  and it is the most sensitive thing the product does. §6 names it and says why the user
  should care, since they are the one who made a promise when they collected it.
- Disconnecting deletes our copy of the tokens and does **not** revoke the app at the
  network, because no connector calls a revocation endpoint. §7 says so and links each
  network's own revocation page.

There is also no delete button, so §11 is a mailbox and a 30-day promise stated plainly,
rather than a sentence implying a control that does not exist. It also covers a person who is
not a user at all but whose details arrived as someone's lead — they can write in without
creating an account.

**Three details are conditions, not editorial.** `/privacy#deletion` is the anchor that goes
in Meta's *Data Deletion Instructions URL* field; the YouTube Terms link, Google's Privacy
Policy link and `myaccount.google.com/permissions` are each required of an app using YouTube
API Services. All four are asserted by tests that read the page source as text, which is
unusual and justified in a comment: the failure mode is a tidy-up deleting a link that looked
like boilerplate, and nothing else in the repo would notice.

The model provider is read from `AI_PROVIDER` at render rather than named in prose, so the
policy cannot be quietly falsified by a deployment change. The pages prerender, so the value
is fixed at build — which matches how Vercel treats env vars, and is noted in the file.

Indexing is turned back on for this group alone, against the app-wide `robots: noindex`,
because a legal page has to be publicly verifiable. A test pins both that and the absence of
any session check in the group.

Linked from the login screen — the only public screen, and the one a reviewer with no account
lands on — and from the ops footer.

## Outcome

- ✅ Impact: The one item that serialized every other review gate is unblocked, and it was
  the only one that was code rather than paperwork. Two strings remain before submission,
  and both are reported by `/api/health` instead of being left to memory.
- 🧪 Tests: 16 added (gap reporting, provider naming, the platform-mandated links and
  anchor, no-session-check, indexing, discoverability from login); 363 pass overall, up from
  347; typecheck clean; build succeeds with both pages static; both guard scripts clean.
- 📁 Files: 6 added, 5 edited. Added a tracked home in `specs/006-networks/tasks.md` as
  Phase 7 — T-7.1 is this work, T-7.2 through T-7.6 are the owner's review gates — and
  documented the three hard requirements in `docs/connectors.md` §0b.
- 🔁 Next prompts: Owner items only. Fill `LEGAL_ENTITY` and `LEGAL_CONTACT`, make that
  mailbox live, then start Meta Business Verification — it has no prerequisites and is the
  longest pole.
- 🧠 Reflection: Writing a privacy policy from the migrations rather than from a template is
  what made it worth anything — three of its most important sentences (lead data reaching the
  provider, disconnect not revoking, no delete button) could not have come from a generator,
  and each one is the kind of thing a reviewer checks.

## Evaluation notes (flywheel)

- Failure modes observed: (1) Wrote `(008 T-0.x)` into six files' comments, referencing a
  spec that does not exist — caught on review before committing, and fixed by adding a real
  Phase 7 to 006 and pointing every reference at T-7.1. Inventing a task id is worse than
  omitting one, because it reads as traceable. (2) Left a dangling bullet fragment in the
  terms' section 4 while restructuring it mid-write. (3) First version of the
  no-session-check test grepped for the word `requireSession` and failed on the layout's own
  comment explaining it deliberately has none; re-pinned to the imports, which is what a
  session check actually needs.
- Graders run and results (PASS/FAIL): new file PASS (16); unit suite PASS (363); typecheck
  PASS; build PASS; check:publish-guards PASS; check:public-env PASS; integration SKIPPED
  (no local database — the same 8 files as before).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): The banner and `legal.ready` catch an unfilled
  placeholder, but nothing catches a *stale* one — an address that was filled in and later
  stopped receiving mail. Worth considering whether the production-proof walk should include
  sending one mail to the contact address and reading the reply.
