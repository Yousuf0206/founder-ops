# Running the tests

Two suites, two commands.

```bash
npm test               # 364 unit tests. No database, no Docker. ~12s.
npm run test:integration   # 120 integration tests against a local Supabase. ~25s.
npm run test:all           # both
npm run verify             # the full gate: check + typecheck + unit + integration
```

`npm run check` (the pre-commit gate) runs the static checks, `tsc`, and the
unit suite. It deliberately does **not** need Docker, so it works in CI and on a
machine where the database is not running.

## The integration suite

It needs a local Supabase stack, because it tests things only a real Postgres
can answer: row-level security isolation between workspaces, the `SECURITY
DEFINER` function grants, the daily publish cap under concurrency, and the
approval state machine.

```bash
npx supabase start          # first run pulls images; migrations apply automatically
npm run test:integration
```

`test:integration` reads the URL and keys from `supabase status` **at run time**
and passes them to the test process. Nothing is stored, and there is nothing to
keep in step.

### Do not put the local keys in .env

`TEST_SUPABASE_URL`, `TEST_SUPABASE_ANON_KEY` and
`TEST_SUPABASE_SERVICE_ROLE_KEY` are read from the environment, and `.env` is
loaded as a fallback — but a copy in `.env` goes stale the first time the stack
is recreated with a different JWT secret, and a stale copy is indistinguishable
from a database that is down. Both arrive as `AuthRetryableFetchError: fetch
failed` thirty seconds into `beforeAll`. That is exactly how eight integration
files sat red while the stack underneath them was healthy.

Use `npm run test:integration`. It cannot go stale.

If the values in the environment do not reach a database, the suite now says so
in its first sentence, with the URL it tried and what to run.

### The suite runs one file at a time

`vitest.workspace.ts` gives the integration project a single worker. The eight
files share one local GoTrue, and running them in parallel broke three of them
— `auto-mode`, `caps-and-approvals` and `publish-path` each died in `beforeAll`
with a dropped socket after ~31s, while the same files passed in ~4s alone.
Eight workers creating and deleting users at once is more than the container
will hold open, and it surfaces as a network error rather than a 429.

Serialising costs about twenty seconds. Do not remove it to save them.

## Two Supabase projects on one machine

Local Supabase uses the **same anon and service-role keys for every project**,
and the default ports are the same too. If another project's stack is already on
54321, `supabase start` here fails with `port is already allocated` — and worse,
a `TEST_SUPABASE_URL` of `127.0.0.1:54321` will authenticate happily against
*that* project and start creating and deleting users in it. The safety checks in
`tests/helpers/supabase.ts` only block production and non-local hosts;
`localhost` passes.

Find the other project and stop its containers for the duration:

```bash
docker ps                                   # which project holds the port
docker stop supabase_kong_<other> supabase_db_<other> ...
```

`docker stop` is reversible — `docker start` brings the containers back as they
were. `supabase stop` removes them, and bringing that project back then needs
`supabase start` from its own directory.

## If storage comes up unhealthy

The storage container can fail its health check on Windows while every service
the tests need is fine. `supabase start` rolls the whole stack back when that
happens, which looks like a total failure:

```bash
npx supabase start --ignore-health-check
```

The integration tests use Postgres, GoTrue and PostgREST. None of them touch
storage.
