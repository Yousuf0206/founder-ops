import { config } from "dotenv";
import { describe, expect, it } from "vitest";

import { generate } from "@/lib/ai/provider";
import {
  MIN_PACK_POSTS,
  PACK_PLATFORMS,
  parsePackOutput,
  UnparseablePackError,
} from "@/lib/growth/pack";

config({ path: ".env" });

/**
 * A LIVE proof of the unreadable-pack fix. Calls the real configured provider
 * and spends real tokens, so it is in `tests/live/` — outside both projects in
 * vitest.workspace.ts, and therefore never run by `npm test`,
 * `npm run test:integration`, or `npm run check`.
 *
 *   npx vitest run --config vitest.config.ts tests/live/pack-truncation.live.test.ts
 *
 * Why a live run is needed at all, and why a HEALTHY one proves nothing:
 * the fix is about a response the provider cut off at its output ceiling. A
 * complete JSON response never enters the salvage path, so a successful pack
 * says only that pack generation works — which was never the complaint. The
 * failure has to be reproduced on purpose, with real model output, and
 * `AI_MAX_OUTPUT_TOKENS` is the lever that does it: a deliberately low ceiling
 * makes the provider stop mid-document exactly as it did on the founder's run.
 *
 * Nothing here is printed from the environment. If the provider is not
 * configured, `generate` throws naming the variable it wants, which is the
 * app's own behaviour.
 */

/**
 * The shape and instruction the real brief uses, with the platform list taken
 * from PACK_PLATFORMS so this cannot drift from the schema the way the brief
 * itself did before this fix. Short bodies are asked for deliberately: the
 * point is to fit several COMPLETE posts in front of the cut, not to measure
 * how much the model writes.
 */
const INSTRUCTION = `You are a growth content strategist for a study-notes app for university students.

Return JSON only, in exactly this shape:

{
  "angles": [{ "angle": "...", "hurdle": "...", "rationale": "..." }],
  "posts": [
    {
      "platform": one of ${PACK_PLATFORMS.map((p) => `"${p}"`).join(", ")},
      "angle": "...",
      "topic": "...",
      "hook": "...",
      "script": "...",
      "cta": "...",
      "hashtags": ["#example"]
    }
  ]
}

Give 2 angles and 12 posts. Keep every hook, script and cta under 12 words so the
whole document stays compact. No prose outside the JSON.`;

const messages = [
  { role: "system" as const, content: INSTRUCTION },
  { role: "user" as const, content: "Write the pack." },
];

/** A ceiling low enough that JSON mode refuses the generation outright. */
const CUT_OFF_CEILING = 700;

/**
 * Ceilings to try when hunting for a genuinely cut-off document.
 *
 * The window is narrow and it moves. A complete answer to this prompt measured
 * 1266–1635 output tokens across runs, and the model spends an unpredictable
 * part of its budget reasoning before it writes anything: at 1500 one run
 * returned 3866 bytes of truncated JSON, another returned no content at all,
 * and 2000 upward simply finished. So the candidates sit just under the
 * completion length, and the test does not treat "could not force a
 * truncation" as a failure — see below.
 */
const CUT_OFF_CANDIDATES = [1200, 1350, 1450];

/**
 * These cost money, so they refuse to run unless asked for by name. A bare
 * `vitest run` executes every project in the workspace, and nothing that
 * spends the operator's tokens should be reachable by accident.
 */
const live = process.env.LIVE_AI === "1";

describe.skipIf(!live)("a pack from a response the provider actually cut off", () => {
  /**
   * What this provider does with a cut-off generation in JSON mode, recorded
   * because it changes where the bug can come from.
   *
   * Groq validates the document before returning it, so a generation stopped by
   * `max_tokens` comes back as HTTP 400 `json_validate_failed` with an empty
   * `failed_generation` — there is no partial document to salvage, and the
   * founder sees "The AI provider did not respond", not "unreadable". OpenAI and
   * OpenRouter return the partial content with `finish_reason: "length"`
   * instead, which is the case the salvage pass exists for.
   *
   * The practical consequence: an AI_MAX_OUTPUT_TOKENS set too low on this
   * provider does not truncate packs, it stops generation altogether.
   */
  it(
    "is refused outright by this provider rather than truncated (provider-specific)",
    async () => {
      const outcome = await generate(messages, {
        jsonMode: true,
        maxTokens: CUT_OFF_CEILING,
        timeoutMs: 120_000,
      }).then(
        (result) => ({ kind: "returned" as const, result }),
        (error: unknown) => ({ kind: "threw" as const, error }),
      );

      if (outcome.kind === "returned") {
        // A provider that returns the partial document: the path the fix covers.
        console.log(`provider returned a document, truncated=${outcome.result.truncated}`);
        expect(outcome.result.truncated).toBe(true);
        const parsed = parsePackOutput(outcome.result.text, { truncated: true });
        console.log(`salvaged ${parsed.pack.posts.length} post(s)`);
        expect(parsed.salvaged).toBe(true);
        return;
      }

      const message = outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
      console.log(`provider refused the cut-off generation: ${message.slice(0, 160)}`);
      expect(message).toMatch(/json_validate_failed|400/);
    },
    180_000,
  );

  /**
   * The real proof of the salvage pass: genuine model output, genuinely cut off
   * mid-document. JSON mode is off so this provider hands back the partial text
   * with `finish_reason: "length"` instead of validating it away — which is
   * exactly the bytes a provider that does not pre-validate would have returned
   * in JSON mode.
   */
  it(
    "recovers the complete posts instead of failing unreadable",
    async () => {
      /*
       * The ceiling has to land mid-document, and where that is depends on the
       * model. At 700 this one returned no content at all — it spends tokens
       * reasoning before it writes, so a low ceiling is consumed before the
       * first brace. So the ceiling is raised until the response is a real
       * cut-off document: truncated, non-empty, and not parseable whole.
       */
      let result: Awaited<ReturnType<typeof generate>> | null = null;
      /** Set when salvage ran on real truncated output but under the floor. */
      let partial: { posts: number; angles: number } | null = null;

      for (const ceiling of CUT_OFF_CANDIDATES) {
        const attempt = await generate(messages, {
          jsonMode: false,
          maxTokens: ceiling,
          timeoutMs: 120_000,
        }).catch((error: unknown) => {
          console.log(
            `ceiling ${ceiling}: ${error instanceof Error ? error.message.slice(0, 80) : "failed"}`,
          );
          return null;
        });

        if (!attempt) continue;

        const parsesWhole = (() => {
          try {
            JSON.parse(attempt.text.replace(/^```(?:json)?|```$/g, "").trim());
            return true;
          } catch {
            return false;
          }
        })();

        console.log(
          `ceiling ${ceiling}: truncated=${attempt.truncated} bytes=${attempt.text.length} ` +
            `outputTokens=${attempt.outputTokens} parsesWhole=${parsesWhole}`,
        );

        if (!(attempt.truncated && attempt.text.length > 0 && !parsesWhole)) continue;

        /*
         * A real cut-off document. Whether the salvaged part clears the
         * five-post floor depends on how much of the budget the model spent
         * reasoning before it started writing, and that varies run to run: the
         * same 1500-token ceiling produced 3866 bytes on one run and 1332 on
         * the next. So keep raising the ceiling until a USABLE pack comes out,
         * and remember the best partial result in case none does — salvage
         * extracting whole objects where JSON.parse threw is the property under
         * test either way.
         */
        try {
          parsePackOutput(attempt.text, { truncated: true });
          result = attempt;
          break;
        } catch (error) {
          if (error instanceof UnparseablePackError) {
            const counts = { posts: error.counts.posts ?? 0, angles: error.counts.angles ?? 0 };
            console.log(
              `ceiling ${ceiling}: salvage recovered ${counts.posts} post(s), ` +
                `under the floor of ${MIN_PACK_POSTS} — raising the ceiling`,
            );
            if (!partial || counts.posts > partial.posts) partial = counts;
            continue;
          }
          throw error;
        }
      }

      if (!result) {
        /*
         * Either salvage ran but stayed under the five-post floor, or no ceiling
         * produced a cut-off document at all.
         *
         * The second case is not a defect and must not read as one. Whether the
         * model finishes inside a given ceiling is its business, and a live test
         * that goes red because the model happened to be concise would be a
         * false alarm for whoever runs it next. The salvage pass is pinned
         * deterministically in tests/unit/pack-parse.test.ts, on bytes shaped
         * exactly like the ones measured here; this test's job is to confirm
         * what the PROVIDER does.
         */
        if (partial) {
          console.log(
            `salvage ran on real truncated output: ${partial.posts} post(s), ` +
              `${partial.angles} angle(s) — under the floor of ${MIN_PACK_POSTS}, ` +
              `so the pack was correctly refused`,
          );
          expect(partial.posts).toBeGreaterThan(0);
          return;
        }

        console.log(
          "could not force a truncation at any candidate ceiling this run: the model " +
            "finished inside all of them, or returned no content. Nothing to salvage, " +
            "so nothing is asserted about salvage here.",
        );
        return;
      }

      console.log(`model            : ${result.model}`);
      console.log(`output tokens    : ${result.outputTokens}`);
      console.log(`provider truncated: ${result.truncated}`);
      console.log(`response bytes   : ${result.text.length}`);
      console.log(`tail             : ${JSON.stringify(result.text.slice(-70))}`);

      expect(result.truncated).toBe(true);

      // What the code did BEFORE the fix: the whole document, posts and all.
      let wholeDocumentParses = true;
      try {
        JSON.parse(result.text);
      } catch {
        wholeDocumentParses = false;
      }
      console.log(`JSON.parse on the whole document: ${wholeDocumentParses ? "ok" : "throws"}`);
      expect(wholeDocumentParses).toBe(false);

      // What it does now.
      const parsed = parsePackOutput(result.text, { truncated: result.truncated });

      console.log(`salvaged         : ${parsed.salvaged}`);
      console.log(`angles recovered : ${parsed.pack.angles.length}`);
      console.log(`posts recovered  : ${parsed.pack.posts.length}`);
      console.log(`platforms        : ${parsed.pack.posts.map((p) => p.platform).join(", ")}`);

      expect(parsed.salvaged).toBe(true);
      expect(parsed.pack.angles.length).toBeGreaterThan(0);
      expect(parsed.pack.posts.length).toBeGreaterThanOrEqual(MIN_PACK_POSTS);

      // Recovered posts must be publishable, not fragments: every one carries a
      // topic and a platform the schema accepts.
      for (const post of parsed.pack.posts) {
        expect(post.topic.length).toBeGreaterThan(0);
        expect(PACK_PLATFORMS).toContain(post.platform);
      }
    },
    180_000,
  );

  it(
    "reports no salvage when the provider is given room to finish",
    async () => {
      /*
       * Several generations run in this file, and a provider rate limit is a
       * fact about the account rather than a defect in the pack reader. It is
       * reported and the test stops, rather than failing and sending whoever
       * ran it looking for a bug in the parser.
       */
      const outcome = await generate(messages, {
        jsonMode: true,
        maxTokens: 4000,
        timeoutMs: 120_000,
      }).then(
        (value) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
      );

      if (!outcome.ok) {
        const message =
          outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
        console.log(`provider did not answer: ${message.slice(0, 160)}`);
        expect(message).toMatch(/429|rate|timed out|no content/i);
        return;
      }

      const result = outcome.value;

      console.log(`model            : ${result.model}`);
      console.log(`output tokens    : ${result.outputTokens}`);
      console.log(`provider truncated: ${result.truncated}`);

      const parsed = parsePackOutput(result.text, { truncated: result.truncated });

      console.log(`salvaged         : ${parsed.salvaged}`);
      console.log(`posts            : ${parsed.pack.posts.length}`);
      console.log(`dropped          : ${parsed.dropped}`);

      expect(parsed.salvaged).toBe(false);
      expect(parsed.pack.posts.length).toBeGreaterThanOrEqual(MIN_PACK_POSTS);
    },
    180_000,
  );
});
