---
id: 0046
title: Where To Add Connector Credentials
stage: explainer
date: 2026-11-30
surface: agent
model: claude-opus-5
feature: 006-networks
branch: main
user: muhammad.yousuf02
command: (chat question)
labels: ["connectors","env","vercel","oauth","T-6.1"]
links:
  spec: specs/006-networks/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/006-networks/0046-where-to-add-connector-credentials.explainer.prompt.md
tests:
 - none (no source changed; read production /api/health)
---

## Prompt

Now what to do? I have created the credentials. where to add them?

## Response snapshot

Fresh session, so the project state was re-read rather than recalled: `env.example`,
`lib/connectors/*/oauth.ts` for the exact variable names, the connect route for how the
redirect URI is built (`${origin}/api/ops/connections/<platform>/callback`), and PHR 0045,
which left T-6.1 blocked on the owner's Meta and X credentials.

Production `/api/health` at commit `842926f` confirms the gap is unchanged:
`publish.linkedin: true`, and `meta`, `x`, `tiktok`, `youtube` all `false`;
`withheld: ["youtube","tiktok"]`; `legal.ready: true`.

Answer given: credentials go in two places, never in code — `.env` for local development and
Vercel Production environment variables for the live host — and a third step that is not an
env var at all: the redirect URL must be registered inside the platform's own app, or the
consent screen rejects the callback before any of this matters. Exact variable names and
redirect URLs were read from the source rather than remembered. No secret was requested in
chat; commands use `printf '%s'` so no trailing newline is sealed into a secret, and the
env change needs a redeploy before it is live.

## Outcome

- ✅ Impact: The owner has the exact variable names, the exact redirect URLs to register, and
  the order of operations (register URL → set env → redeploy → re-read `/api/health`).
- 🧪 Tests: None run; no source changed. Production health read as the state check.
- 📁 Files: this record only.
- 🔁 Next prompts: Once Meta and/or X keys are set and redeployed, run the connect walk for
  that network with the owner's own account. Keep `PUBLISH_WITHHELD=youtube,tiktok` until
  each audit lands.
- 🧠 Reflection: The question "where do they go" has three answers, and the one people miss
  is the platform-side redirect URL — which is why it was named first.

## Evaluation notes (flywheel)

- Failure modes observed: reading `.env` was correctly denied by a sandbox deny rule, so the
  local state of these variables is unknown to the session; variable names were taken from
  the oauth modules instead, which is the better source anyway.
- Graders run and results (PASS/FAIL): production health read PASS.
- Prompt variant (if applicable): N/A
- Next experiment (smallest change to try): the question is asked each time because nothing
  in the repo answers it in one place — a short "adding credentials" section at the top of
  `docs/connectors.md`, with both destinations and the redirect URLs, would retire it.
