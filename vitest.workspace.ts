import { defineWorkspace } from "vitest/config";

/**
 * Two projects, because the two suites have opposite needs.
 *
 * The unit tests are pure and want every core. The integration tests all talk
 * to ONE local Supabase, and running their eight files in parallel broke three
 * of them: `auto-mode`, `caps-and-approvals` and `publish-path` each died in
 * `beforeAll` with `AuthRetryableFetchError: fetch failed` after ~31s, while
 * the same files passed in 4s when run alone. Nothing was wrong with the tests
 * — eight workers creating and deleting users at once is more than the local
 * GoTrue container will hold open, and the failure surfaces as a dropped
 * socket rather than a 429, which is what made it look like a broken suite.
 *
 * So the integration project runs its files one at a time. It costs about
 * twenty seconds and it is the difference between a suite that is trusted and
 * a suite with three files everyone has learned to ignore.
 */
export default defineWorkspace([
  {
    extends: "./vitest.config.ts",
    test: {
      name: "unit",
      include: ["tests/unit/**/*.test.ts"],
    },
  },
  {
    extends: "./vitest.config.ts",
    test: {
      name: "integration",
      include: ["tests/integration/**/*.test.ts"],
      // One worker, one file at a time. `fileParallelism` is a root-only
      // option, so the pool is what carries this per project.
      pool: "threads",
      poolOptions: { threads: { singleThread: true } },
    },
  },
]);
