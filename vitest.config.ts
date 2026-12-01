import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // Vitest has no client bundle, so the real `server-only` package cannot
      // resolve. The stub lets server modules be unit-tested; `next build`
      // still enforces the real guard.
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    /*
     * `include` deliberately lives in vitest.workspace.ts, per project, and not
     * here. A project that `extends` this file inherits the root `include`, and
     * with `tests/**` set here BOTH projects matched every file — the suite
     * reported 968 tests and 68 files, each one run twice, with unit files
     * labelled `|integration|`. A green double-run is worse than a red one: it
     * hides which project a test actually ran under.
     *
     * Running vitest with no workspace (a single file path, say) still works:
     * with no `include`, Vitest falls back to its own default glob.
     */
    // RLS tests round-trip to a real Postgres.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
