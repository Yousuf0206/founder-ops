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
 * A URL that answers is the difference between a useful error here and a
 * thirty-second timeout inside beforeAll. `/auth/v1/health` needs no key.
 */
const health = await fetch(new URL("/auth/v1/health", env.API_URL), {
  signal: AbortSignal.timeout(5000),
}).catch((error) => error);

if (health instanceof Error) {
  die([
    `${env.API_URL} did not answer (${health.message}).`,
    "The CLI believes the stack is up, but nothing is listening on that port.",
    "Try:   npx supabase stop && npx supabase start",
  ]);
}
if (!health.ok) {
  die([`${env.API_URL} answered ${health.status} on /auth/v1/health; the auth service is not ready.`]);
}

console.log(`with-local-supabase: using ${env.API_URL}`);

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
