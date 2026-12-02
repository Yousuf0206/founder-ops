#!/usr/bin/env node
/**
 * Runs a command with TEST_SUPABASE_* pointing at the local Supabase stack.
 *
 * Why this exists: the integration suite needs three values, and they used to
 * be copied by hand into `.env`. A hand-copied credential goes stale silently.
 * The eight integration files were failing with `AuthRetryableFetchError: fetch
 * failed` against a running, healthy local stack, because the values in `.env`
 * no longer matched what the CLI was serving — and the suite cannot tell "your
 * .env is out of date" from "the database is down". Both arrive as a dropped
 * socket thirty seconds into `beforeAll`.
 *
 * So nothing is stored. The values are read from `supabase status` at run time,
 * which is the only thing that actually knows them, and they are passed to the
 * child process in its environment — never written to a file, never printed.
 *
 *   node scripts/with-local-supabase.mjs vitest run --project integration
 *
 * These are the well-known local development keys, identical on every machine
 * and worthless off localhost. They are not secrets, but they are also not
 * worth leaving lying around in a file that `git status` watches.
 */
import { spawn, spawnSync } from "node:child_process";

const command = process.argv.slice(2);
if (command.length === 0) {
  console.error("usage: node scripts/with-local-supabase.mjs <command> [args...]");
  process.exit(2);
}

function die(lines) {
  console.error("\nwith-local-supabase: " + lines.join("\n  "));
  console.error("");
  process.exit(1);
}

/** `supabase status -o env` is the only source of truth for the local keys. */
const status = spawnSync("npx", ["--no-install", "supabase", "status", "-o", "env"], {
  encoding: "utf8",
  shell: process.platform === "win32",
});

if (status.status !== 0) {
  const detail = `${status.stderr ?? ""}${status.stdout ?? ""}`.trim();
  die([
    "could not read the local Supabase status, so the integration tests have no database.",
    "",
    "Start it with:   npx supabase start",
    "",
    "If that fails because Docker is not running, start Docker Desktop first.",
    "If it fails on a port already allocated, another local Supabase project is",
    "using it — `docker ps` shows which, and stopping that project's containers",
    "frees the port.",
    "",
    detail ? `The CLI said: ${detail.split("\n")[0]}` : "",
  ]);
}

/** Parse KEY="value" lines without eval'ing anything. */
const env = {};
for (const line of status.stdout.split("\n")) {
  const match = /^([A-Z0-9_]+)="?(.*?)"?\s*$/.exec(line.trim());
  if (match) env[match[1]] = match[2];
}

const missing = ["API_URL", "ANON_KEY", "SERVICE_ROLE_KEY"].filter((key) => !env[key]);
if (missing.length > 0) {
  die([
    `the local Supabase status did not report ${missing.join(", ")}.`,
    "The stack may be only partly up — try: npx supabase stop && npx supabase start",
  ]);
}

/*
 * WAITS for the stack rather than probing it once.
 *
 * This was a single 5s fetch of `/auth/v1/health`, and it was not enough. Every
 * flaky integration run in this project traced back to the same thing: the
 * suite started seconds after `supabase start` or `supabase db reset`, when the
 * gateway answers a health check but cannot yet carry ten parallel RPCs. The
 * symptoms were `AuthRetryableFetchError: fetch failed` in `beforeAll` and the
 * concurrency test in caps-and-approvals timing out at 30s — measured: 30
 * parallel requests to a cold gateway returned 1 success and 29 timeouts, and
 * the same 30 against a warm one returned 30 successes in 170ms.
 *
 * So readiness is two things, both required, polled until they hold:
 *
 *   - GoTrue answers `/auth/v1/health`, which is what creates test users
 *   - PostgREST SERVES THIS PROJECT'S SCHEMA, not merely answers
 *
 * The second is the one that bit hardest. `supabase db reset` applies the
 * migrations and then restarts the containers, so for a few seconds PostgREST
 * is up and routing while its schema cache still predates the migrations. Every
 * request for a known table comes back 404 `PGRST205 unknown relation`, and an
 * RPC comes back `PGRST202 function not found in the schema cache`. Observed:
 * all nine integration files failing at once, with
 * `tests/helpers/supabase.ts` reporting "this is not this project's database"
 * — because from the API's point of view, for those few seconds, it wasn't.
 *
 * So readiness asks for the table that guard asks for. Waiting here is better
 * than a longer timeout inside the tests: a cold stack is not a slow test, it
 * is a test that should not have started yet.
 */
/*
 * Generous on purpose. Measured on this machine: after `supabase db reset`
 * restarts the containers, the stack took 82.5 SECONDS before it could serve
 * the admin API and this project's schema three times in a row — and then the
 * whole suite passed 130/130. The previous gate opened after a single 5s probe,
 * at about 1.5s, which is the entire reason the integration tests looked flaky.
 *
 * 82.5s against a 90s ceiling is too fine a margin, and the asymmetry is stark:
 * waiting longer costs seconds on a cold stack and nothing at all on a warm one,
 * while timing out early costs a full red suite that says nothing true.
 */
const READY_TIMEOUT_MS = 180_000;

/**
 * Probes the endpoint the suites actually hit first.
 *
 * `/auth/v1/health` answering was not enough: it is served by GoTrue before
 * GoTrue can do admin work, so the gate opened and then every `beforeAll` died
 * creating its first user. This asks the admin API the same question
 * `createUser` does, with the same key, so a pass means the next thing the
 * tests do will work.
 */
async function adminApiServes() {
  try {
    const response = await fetch(
      new URL("/auth/v1/admin/users?page=1&per_page=1", env.API_URL),
      {
        signal: AbortSignal.timeout(5000),
        // No keep-alive reuse while probing: a socket opened against a gateway
        // that was still starting is exactly the one that hangs later.
        headers: {
          connection: "close",
          apikey: env.SERVICE_ROLE_KEY,
          authorization: `Bearer ${env.SERVICE_ROLE_KEY}`,
        },
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * True once PostgREST will answer for a table the migrations create.
 *
 * `growth_packs` deliberately matches the fingerprint
 * `tests/helpers/supabase.ts` checks, so the gate waits for exactly what the
 * guard demands. A 404 means the schema cache has not caught up (or the
 * migrations really are absent, which the guard then reports properly); a 200
 * or a 401 both mean the relation is known.
 */
async function schemaServed() {
  try {
    const response = await fetch(
      new URL("/rest/v1/growth_packs?select=id&limit=1", env.API_URL),
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          connection: "close",
          apikey: env.ANON_KEY,
          authorization: `Bearer ${env.ANON_KEY}`,
        },
      },
    );
    return response.status !== 404;
  } catch {
    return false;
  }
}

/**
 * Three passes in a row, not one.
 *
 * Right after `supabase db reset` restarts the containers, this gateway answers
 * intermittently — one probe succeeding says nothing about the next. Requiring
 * consecutive passes, spaced out, is what distinguishes "up" from "settled",
 * and it is the difference between a suite that starts too early and one that
 * waits two more seconds.
 */
const REQUIRED_PASSES = 3;

const startedWaiting = Date.now();
let ready = false;
let lastMissing = "";
let passes = 0;

while (Date.now() - startedWaiting < READY_TIMEOUT_MS) {
  // Sequentially, not with Promise.all. Docker Desktop's port proxy on Windows
  // has been measured dropping one of two SIMULTANEOUS connections to this
  // gateway right after a container restart, which would make the readiness
  // probe itself the flakiest thing in the run.
  const admin = await adminApiServes();
  const schema = admin && (await schemaServed());

  if (admin && schema) {
    passes += 1;
    if (passes >= REQUIRED_PASSES) {
      ready = true;
      break;
    }
  } else {
    // Any stumble starts the count again: the point is a settled stack.
    passes = 0;
    lastMissing = !admin ? "the auth admin API" : "this project's schema";
  }

  await new Promise((resolve) => setTimeout(resolve, 700));
}

if (!ready) {
  die([
    `${env.API_URL} is not serving after ${Math.round(READY_TIMEOUT_MS / 1000)}s (${lastMissing} not answering).`,
    "The CLI believes the stack is up, but it is not carrying requests for this",
    "project. If the schema never appears, the migrations may not have applied:",
    "    npx supabase db reset",
    "Try:   npx supabase stop && npx supabase start",
  ]);
}

const waited = Date.now() - startedWaiting;
console.log(
  `with-local-supabase: using ${env.API_URL}` +
    (waited > 1500 ? ` (waited ${(waited / 1000).toFixed(1)}s for the stack)` : ""),
);

/*
 * Set directly on the child's environment. `tests/helpers/supabase.ts` loads
 * `.env` with dotenv, which does NOT overwrite a variable that is already set —
 * so these win over whatever stale values that file holds, which is the entire
 * point.
 */
const child = spawn(command[0], command.slice(1), {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    TEST_SUPABASE_URL: env.API_URL,
    TEST_SUPABASE_ANON_KEY: env.ANON_KEY,
    TEST_SUPABASE_SERVICE_ROLE_KEY: env.SERVICE_ROLE_KEY,
  },
});

child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
