---
id: 0044
title: Publish the registered address
stage: green
date: 2026-11-29
surface: agent
model: claude-opus-5
feature: 006-networks
branch: main
user: muhammad.yousuf02@gmail.com
command: (conversation)
labels: ["legal", "app-review", "privacy", "terms", "owner-input", "business-verification"]
links:
  spec: specs/006-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - lib/legal/entity.ts
 - specs/006-networks/tasks.md
tests:
 - npx vitest run tests/unit — 363 passed, 0 failed
 - npx tsc --noEmit — clean
 - npm run build — succeeds; the address renders under the contact section of both pages,
   confirmed in the prerendered HTML
---

## Prompt

PanjatanTech is the registered name, no suffix
Legal Address: House # A-201, 2nd Floor, KDA Officers Housing Society, Near National Stadium, Karachi

## Response snapshot

Filled `LEGAL_ADDRESS`, the one slot 0043 left deliberately empty. Both pages print it under
their contact section; nothing else changed, because the slot and the conditional render were
already there.

Stored as an array joined with newlines rather than one long string, because both pages render
it with `whitespace-pre-line` — the line breaks are what make it read as a postal address
instead of a sentence. Added "Pakistan" to the final line: the jurisdiction is already stated
twice in the prose, but a postal address read by a reviewer in Menlo Park or Dublin needs the
country on the address itself.

**T-7.2b is closed rather than quietly dropped.** The registered name is PanjatanTech with no
suffix, which is what both pages already said — so the answer changed nothing, and that is the
point: Business Verification compares the policy against the incorporation documents, and a
suffix mismatch is a rejection rather than a correction. Asking cost one line; assuming could
have cost a review round.

T-7.2a is now the only thing left on T-7.2: send mail to the published address from outside
and read it. Code cannot check that.

## Outcome

- ✅ Impact: Both documents now name a registered company, a working domain's mailbox and a
  findable street address — the three things a reviewer looks for when deciding whether a
  privacy policy belongs to a real business.
- 🧪 Tests: 363 pass, unchanged; typecheck clean; build clean; the address confirmed present
  in the prerendered HTML of both pages.
- 📁 Files: 2 edited.
- 🔁 Next prompts: T-7.2a (prove the mailbox receives mail), then T-7.3 — Meta Business
  Verification, which has no prerequisites and is the longest pole in the whole review
  programme.
- 🧠 Reflection: This was a two-line change because 0043 built the empty slot and the
  conditional render at the moment the question was asked, rather than waiting for the answer.
  The cheap version of "we might add an address later" is the slot, not a TODO.

## Evaluation notes (flywheel)

- Failure modes observed: None in this change. Worth recording from the previous one: the
  CRLF churn in 0043 came from editing a page with a Python rewrite instead of a line-level
  edit, on a repo with no `.gitattributes` and `core.autocrlf=false`. Line-level edits only,
  on this repo, unless a whole file genuinely has to be rewritten.
- Graders run and results (PASS/FAIL): unit PASS (363); typecheck PASS; build PASS; rendered
  HTML inspected PASS (address present on both pages, LF endings intact); integration SKIPPED
  (no local database).
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): Nothing here. The remaining legal-page risk is a
  published contact that stops receiving mail later, which no test can see.
