---
id: 0043
title: Fill the legal identity
stage: green
date: 2026-11-29
surface: agent
model: claude-opus-5
feature: 006-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["legal", "app-review", "privacy", "terms", "owner-input"]
links:
  spec: specs/006-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - lib/legal/entity.ts
 - app/(legal)/privacy/page.tsx
 - app/(legal)/terms/page.tsx
 - specs/006-networks/tasks.md
tests:
 - npx vitest run tests/unit — 363 passed, 0 failed (unchanged count: the gap tests pass
   values in rather than reading the constants, so filling them in did not turn the suite red)
 - npx tsc --noEmit — clean
 - npm run build — succeeds; both pages prerender and no longer render the unfinished banner
---

## Prompt

Company Name : PanjatanTech
you want contact number or company address?

Email: muhammad.yousuf@panjatantech.com

## Response snapshot

Filled both outstanding values in `lib/legal/entity.ts`: `LEGAL_ENTITY` is **PanjatanTech**
and `LEGAL_CONTACT` is the company mailbox on `panjatantech.com`. Verified against the built
HTML rather than assumed — the unfinished banner is gone from both pages, §1 reads "operated
by PanjatanTech, based in Pakistan", and both contact sections render the address.

**Answered the question rather than taking what was offered.** An email address was the only
required value: it is what both pages publish for privacy, data and deletion requests, and it
is where four sets of reviewers write. A postal address is optional and worth having, so it
got a slot — `LEGAL_ADDRESS`, empty by default, omitted from both pages when empty, and
deliberately not in `REQUIRED` so an empty one raises no gap. A phone number got no slot at
all: no review asks for one, and publishing it attracts callers rather than reviewers.

**The gap tests held up, which is the point of how they were written.** 0042 took the values
as an argument instead of reading the module constants precisely so that filling them in
would not fail the suite — the alternative design would have asserted "two gaps" and gone red
on the day the work was finished. Count stayed at 363.

Two owner items split out of T-7.2 rather than marked done with it, because neither is
checkable from code:

- **T-7.2a** — send a mail to the published address from outside and read it. Meta has
  rejected apps over a contact that bounced, and nothing in the repo can tell a live mailbox
  from a typed string.
- **T-7.2b** — confirm whether the registered name carries a suffix. Business Verification
  compares the policy against the incorporation documents, and a mismatch is a rejection, not
  a correction. "PanjatanTech" is what was given, so it is what the page says.

## Outcome

- ✅ Impact: `/privacy` and `/terms` are now finished documents rather than drafts with a
  warning, so they can be handed to a reviewer — once the mailbox is proved live.
  `/api/health` reports `legal.ready: true`.
- 🧪 Tests: 363 pass, unchanged; typecheck clean; build clean; banner confirmed absent in the
  prerendered HTML of both pages.
- 📁 Files: 4 edited, 0 added.
- 🔁 Next prompts: T-7.2a (prove the mailbox) and T-7.2b (the exact registered name), then
  T-7.3 — Meta Business Verification, which has no prerequisites and is the longest pole.
- 🧠 Reflection: The useful move was declining both options offered and naming the one thing
  actually needed. "Contact number or company address?" had a third answer, and answering the
  question as asked would have published a phone number nobody wanted and still left the
  policy without a contact.

## Evaluation notes (flywheel)

- Failure modes observed: None. The one judgement call was whether to publish a named mailbox
  rather than a role alias like `privacy@`; flagged to the owner — a role alias survives staff
  changes and attracts less scraping of a named person — and left as the owner chose it.
- Graders run and results (PASS/FAIL): unit PASS (363); typecheck PASS; build PASS; rendered
  HTML inspected PASS (banner gone, entity and contact present on both pages); integration
  SKIPPED (no local database).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Nothing on these pages. The remaining risk is a
  contact address that is correct today and silently stops receiving mail later, which is a
  monitoring question rather than a code one.
