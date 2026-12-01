import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env" });

/**
 * Test harness against a LOCAL Supabase instance (T0.12), or an explicitly
 * opted-in dedicated remote test project (no local Docker available).
 *
 * These tests create and delete real users and workspaces. They refuse to run
 * against TEST_SUPABASE_URL when it is missing, when it is local but the app's
 * own project (a copy-paste mistake), or when it points remote without the
 * explicit TEST_SUPABASE_ALLOW_REMOTE=true opt-in — so a misconfigured
 * .env cannot aim them at production by accident.
 */

export function testEnv() {
  const url = process.env.TEST_SUPABASE_URL;
  const anonKey = process.env.TEST_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceRoleKey) return null;

  const host = new URL(url).hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";

  // Tests only touch rows they create (@example.test users and their workspaces)
  // and delete them afterwards, but a crashed run can leave residue — so pointing
  // them at the app's own project needs its own, separate opt-in.
  if (url === process.env.NEXT_PUBLIC_SUPABASE_URL) {
    if (process.env.TEST_SUPABASE_ALLOW_APP_PROJECT !== "true") {
      throw new Error(
        "Refusing to run destructive tests: TEST_SUPABASE_URL is the same as NEXT_PUBLIC_SUPABASE_URL (production). " +
          "Set TEST_SUPABASE_ALLOW_APP_PROJECT=true to run against the app's project deliberately.",
      );
    }
  } else if (!isLocal && process.env.TEST_SUPABASE_ALLOW_REMOTE !== "true") {
    throw new Error(
      `Refusing to run destructive tests against ${host}. TEST_SUPABASE_URL must be local, ` +
        `or set TEST_SUPABASE_ALLOW_REMOTE=true to confirm this is a dedicated remote test project.`,
    );
  }

  return { url, anonKey, serviceRoleKey };
}

export function adminClient(env: NonNullable<ReturnType<typeof testEnv>>): SupabaseClient {
  return createClient(env.url, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Turns an unreachable database into a sentence someone can act on.
 *
 * Every suite here starts by creating users, so when there is no database the
 * first thing that happens is a dropped socket inside `beforeAll` — reported as
 * `AuthRetryableFetchError: fetch failed` after the 60s hook timeout, with no
 * mention of Supabase, Docker, or the URL it tried. Eight files failed that way
 * for long enough that the suite stopped being read.
 *
 * The distinction that matters: the variables ARE set (so the tests do not
 * skip), and the host is local, and nothing answered. That is a stack that is
 * not running or a stale credential — not a bug in the test.
 */
function explainUnreachable(env: NonNullable<ReturnType<typeof testEnv>>, cause: unknown): Error {
  const detail = cause instanceof Error ? cause.message : String(cause);
  return new Error(
    [
      `Could not reach the test database at ${env.url} (${detail}).`,
      "",
      "The integration suite needs a local Supabase stack, and the values it was",
      "given do not reach one. Run it the way that cannot go stale:",
      "",
      "    npm run test:integration",
      "",
      "That reads the URL and keys from `supabase status` at run time rather than",
      "from .env, and says plainly if the stack is down. To start it by hand:",
      "",
      "    npx supabase start",
      "",
      "If the port is already allocated, another local Supabase project holds it —",
      "`docker ps` shows which one.",
    ].join("\n"),
    { cause },
  );
}

/** A network-level failure, as opposed to Postgres or GoTrue saying no. */
function isUnreachable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    /fetch failed/i.test(message) ||
    /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EHOSTUNREACH/i.test(message) ||
    error instanceof TypeError
  );
}

/**
 * Refuses to run against a local database that is not this project's.
 *
 * Local Supabase issues the SAME anon and service-role keys to every project on
 * the machine, and defaults every one of them to port 54321. So a stale
 * `TEST_SUPABASE_URL` does not fail — it succeeds, against whichever project
 * happens to be up, and these tests then create and delete real users in it.
 * The checks in `testEnv()` do not catch that: they block production and
 * non-local hosts, and a neighbouring project on `127.0.0.1` passes both.
 *
 * `growth_packs` arrived in migration 0017 and is specific enough to this
 * schema to serve as the fingerprint. A database without it is not ours, and
 * the run stops before the first user is created rather than after.
 *
 * Memoised on the URL: every suite calls `createUser` repeatedly, and this is
 * one round trip per target, not per user.
 */
const schemaChecks = new Map<string, Promise<void>>();

function assertOurSchema(
  env: NonNullable<ReturnType<typeof testEnv>>,
  admin: SupabaseClient,
): Promise<void> {
  const existing = schemaChecks.get(env.url);
  if (existing) return existing;

  const check = (async () => {
    const { error } = await admin.from("growth_packs").select("id").limit(1);
    if (!error) return;

    if (isUnreachable(error)) throw explainUnreachable(env, error);

    // 42P01 undefined_table / PGRST205 unknown relation: reachable, wrong schema.
    const missing = error.code === "42P01" || error.code === "PGRST205";
    if (!missing) throw error;

    throw new Error(
      [
        `${env.url} is a Supabase database, but it is not this project's.`,
        "",
        "It answered, and the `growth_packs` table is not there — so the migrations",
        "in supabase/migrations have never been applied to it. Local Supabase gives",
        "every project the same keys and the same default port, so this is almost",
        "always another project's stack on 54321.",
        "",
        "These tests create and delete real users. Refusing, rather than doing that",
        "to someone else's database.",
        "",
        "Run the suite the way that targets this project explicitly:",
        "",
        "    npm run test:integration",
        "",
        "`docker ps` shows which project currently holds the port.",
      ].join("\n"),
    );
  })();

  schemaChecks.set(env.url, check);
  return check;
}

/** Creates a confirmed user and returns a client authenticated as them. */
export async function createUser(
  env: NonNullable<ReturnType<typeof testEnv>>,
  admin: SupabaseClient,
  email: string,
): Promise<{ id: string; client: SupabaseClient }> {
  // Before the first user exists, not after.
  await assertOurSchema(env, admin);

  const password = `test-${crypto.randomUUID()}`;

  const created = await admin.auth.admin
    .createUser({ email, password, email_confirm: true })
    .catch((thrown: unknown) => {
      if (isUnreachable(thrown)) throw explainUnreachable(env, thrown);
      throw thrown;
    });

  const { data, error } = created;
  if (error) {
    if (isUnreachable(error)) throw explainUnreachable(env, error);
    throw error;
  }

  const client = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;

  return { id: data.user.id, client };
}

/** Throws on failure: a silently failed cleanup leaves test users behind. */
export async function deleteUser(admin: SupabaseClient, userId: string): Promise<void> {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(`Failed to delete test user ${userId}: ${error.message}`);
}
