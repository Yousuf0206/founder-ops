import { describe, expect, it } from "vitest";

import {
  MIN_PACK_POSTS,
  PACK_PLATFORMS,
  normalizePost,
  parsePackOutput,
  UnparseablePackError,
  type PackPost,
} from "@/lib/growth/pack";

/**
 * Reading a pack out of model output (005 D-1, D-4).
 *
 * The strict reader these tests replaced threw away an entire pack over one
 * malformed post, and did exactly that on production on 2026-11-15 — the
 * identical retry seconds later succeeded. A model is non-deterministic at the
 * edges of a shape, so the reader's job is to keep what is usable and fail only
 * when what survives is not a pack.
 *
 * The failure reasons are tested as carefully as the successes: a founder sees
 * one sentence either way, and the reason is the only thing that makes the next
 * production failure diagnosable.
 */

function post(overrides: Partial<PackPost> = {}): PackPost {
  return {
    platform: "linkedin",
    angle: "Show the work",
    topic: "What nine formats look like",
    hook: "We rebuilt the study set.",
    script: "Here is what came out.",
    cta: "Try it on one lecture.",
    hashtags: ["#edtech"],
    ...overrides,
  };
}

const angles = [{ angle: "Show the work", hurdle: "No proof", rationale: "Because." }];

const output = (posts: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ angles, posts, ...extra });

describe("parsePackOutput — what survives", () => {
  it("reads a well-formed pack unchanged", () => {
    const { pack, dropped } = parsePackOutput(output(Array.from({ length: 6 }, () => post())));

    expect(pack.posts).toHaveLength(6);
    expect(pack.angles).toHaveLength(1);
    expect(dropped).toBe(0);
  });

  it("drops one malformed post rather than the whole pack", () => {
    const posts: unknown[] = [
      ...Array.from({ length: MIN_PACK_POSTS }, () => post()),
      { platform: "linkedin" },
    ];
    const { pack, dropped } = parsePackOutput(output(posts));

    expect(pack.posts).toHaveLength(MIN_PACK_POSTS);
    expect(dropped).toBe(1);
  });

  /**
   * The cap rose from 8 to 12 in 007, with the platform count: six networks and
   * eight posts means two networks get nothing, and which two would have been
   * the model's whim. The behaviour under test is unchanged — a surplus is
   * trimmed rather than refused — so the number here follows the constant
   * rather than being asserted twice.
   */
  it("trims a surplus post instead of refusing the pack", () => {
    const { pack } = parsePackOutput(output(Array.from({ length: 15 }, () => post())));

    expect(pack.posts).toHaveLength(12);
  });

  it("forgives the casing a model reaches for in a platform name", () => {
    const posts = Array.from({ length: MIN_PACK_POSTS }, () => post({ platform: "LinkedIn" as PackPost["platform"] }));
    const { pack, dropped } = parsePackOutput(output(posts));

    expect(dropped).toBe(0);
    expect(pack.posts[0]?.platform).toBe("linkedin");
  });

  /**
   * TikTok used to be the example of a platform we refused, because 006 wrote
   * for four networks. 007 writes for all six, so the post that must still be
   * dropped is one for a network this product has never described.
   */
  it("still refuses a platform that is not one of ours", () => {
    const posts = [
      ...Array.from({ length: MIN_PACK_POSTS }, () => post()),
      post({ platform: "threads" as PackPost["platform"] }),
    ];
    const { dropped } = parsePackOutput(output(posts));

    expect(dropped).toBe(1);
  });

  it("keeps a post for each of the six networks it writes for", () => {
    const posts = PACK_PLATFORMS.map((platform) => post({ platform }));
    const { pack, dropped } = parsePackOutput(output(posts));

    expect(dropped).toBe(0);
    expect(pack.posts).toHaveLength(PACK_PLATFORMS.length);
  });

  it("reads a pack out of a fenced code block", () => {
    const fenced = "```json\n" + output(Array.from({ length: 5 }, () => post())) + "\n```";

    expect(parsePackOutput(fenced).pack.posts).toHaveLength(5);
  });
});

describe("parsePackOutput — the shapes a model reaches for", () => {
  /**
   * `no_angles` is the failure these cover, and it is the expensive one: the
   * angles list gates the whole pack, so one wrong shape there discards posts
   * that were perfectly good and that each name the angle they came from.
   */
  it("reads an angle given as a bare sentence", () => {
    const { pack } = parsePackOutput(
      JSON.stringify({
        angles: ["Show the work", "Name the cost of guessing"],
        posts: [post(), post(), post(), post(), post()],
      }),
    );

    expect(pack.angles).toHaveLength(2);
    expect(pack.angles[0]?.angle).toBe("Show the work");
    // The commentary the schema treats as optional stays empty rather than
    // being invented.
    expect(pack.angles[0]?.hurdle).toBe("");
    expect(pack.angles[0]?.rationale).toBe("");
    expect(pack.posts).toHaveLength(MIN_PACK_POSTS);
  });

  it("does not accept an empty or whitespace-only angle", () => {
    try {
      parsePackOutput(
        JSON.stringify({
          angles: ["", "   "],
          posts: [post(), post(), post(), post(), post()],
        }),
      );
      throw new Error("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(UnparseablePackError);
      expect((error as UnparseablePackError).reason).toBe("no_angles");
    }
  });

  it("keeps an angle whose optional fields came back null", () => {
    // `.default("")` fills an ABSENT key, not a null one — so without the
    // coercion this angle fails to parse and the pack dies on a field that was
    // optional to begin with.
    const { pack } = parsePackOutput(
      JSON.stringify({
        angles: [{ angle: "Show the work", hurdle: null, rationale: null }],
        posts: [post(), post(), post(), post(), post()],
      }),
    );

    expect(pack.angles).toHaveLength(1);
    expect(pack.angles[0]?.hurdle).toBe("");
  });

  it("keeps a post whose optional fields came back null", () => {
    const { pack, dropped } = parsePackOutput(
      JSON.stringify({
        angles,
        posts: [
          { platform: "linkedin", topic: "Nulls everywhere", hook: null, script: null, cta: null },
          post(),
          post(),
          post(),
          post(),
        ],
      }),
    );

    expect(dropped).toBe(0);
    expect(pack.posts).toHaveLength(MIN_PACK_POSTS);
    expect(pack.posts[0]?.hook).toBe("");
    expect(pack.posts[0]?.script).toBe("");
  });

  it("still drops a post with no topic — a required field is not optional", () => {
    const { pack, dropped } = parsePackOutput(
      output([
        { platform: "linkedin", hook: "No topic here" },
        post(),
        post(),
        post(),
        post(),
        post(),
      ]),
    );

    expect(dropped).toBe(1);
    expect(pack.posts).toHaveLength(MIN_PACK_POSTS);
  });

  it("reads hashtags handed back as one line of text", () => {
    const { pack } = parsePackOutput(
      output([
        post({ hashtags: "#edtech #studytips" as unknown as string[] }),
        post(),
        post(),
        post(),
        post(),
      ]),
    );

    expect(pack.posts[0]?.hashtags).toEqual(["#edtech", "#studytips"]);
  });

  it("filters a stray null out of the hashtag list rather than losing the post", () => {
    const { pack, dropped } = parsePackOutput(
      output([
        post({ hashtags: ["#edtech", null, "#studytips"] as unknown as string[] }),
        post(),
        post(),
        post(),
        post(),
      ]),
    );

    expect(dropped).toBe(0);
    expect(pack.posts[0]?.hashtags).toEqual(["#edtech", "#studytips"]);
  });
});

describe("parsePackOutput — a response the provider cut off", () => {
  /**
   * The failure a founder actually hits: the provider stops at its output
   * ceiling partway through the posts array, so the document does not parse as
   * a whole even though the posts before the cut are complete and publishable.
   *
   * Before the salvage pass this threw UnparseablePackError every time, and a
   * retry hit the same ceiling in the same place — "try again" was advice that
   * could not work.
   */
  function cutOff(completePosts: number): string {
    const whole = output(
      Array.from({ length: completePosts }, (_, index) =>
        post({ topic: `Post number ${index + 1}` }),
      ),
    );
    // Cut inside the last object, the way an output ceiling does: drop the
    // closing `]}` and leave a half-written post behind it.
    return `${whole.slice(0, whole.length - 2)},{"platform":"linkedin","topic":"Cut off ha`;
  }

  it("keeps the posts that arrived whole", () => {
    const { pack, salvaged } = parsePackOutput(cutOff(MIN_PACK_POSTS), { truncated: true });

    expect(salvaged).toBe(true);
    expect(pack.posts).toHaveLength(MIN_PACK_POSTS);
    expect(pack.angles).toHaveLength(1);
    expect(pack.posts[0]?.topic).toBe("Post number 1");
  });

  it("does not report a salvage when the document parsed on its own", () => {
    const { salvaged } = parsePackOutput(output([post(), post(), post(), post(), post()]));
    expect(salvaged).toBe(false);
  });

  it("still fails when too few posts survive the cut, with the count", () => {
    try {
      parsePackOutput(cutOff(2), { truncated: true });
      throw new Error("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(UnparseablePackError);
      expect((error as UnparseablePackError).reason).toBe("truncated");
      expect((error as UnparseablePackError).counts.posts).toBe(2);
    }
  });

  it("is not fooled by a brace or a quote inside a post body", () => {
    const tricky = post({
      script: 'He said "use {curly} braces" — then closed with ] and }.',
      topic: "Punctuation that breaks a regex",
    });
    const whole = output([tricky, post(), post(), post(), post()]);
    const cut = `${whole.slice(0, whole.length - 2)},{"platform":"x","topic":"Half a po`;

    const { pack, salvaged } = parsePackOutput(cut, { truncated: true });

    expect(salvaged).toBe(true);
    expect(pack.posts).toHaveLength(MIN_PACK_POSTS);
    expect(pack.posts[0]?.script).toBe(tricky.script);
  });

  it("salvages nothing from prose, which is a different failure", () => {
    try {
      parsePackOutput("I'd be happy to help you write some posts!");
      throw new Error("should have thrown");
    } catch (error) {
      expect((error as UnparseablePackError).reason).toBe("invalid_json");
    }
  });
});

describe("the brief the model is given", () => {
  /**
   * 007 added tiktok and youtube to PACK_PLATFORMS and to the per-platform
   * briefs, but the line naming the allowed values for the `platform` field
   * kept its original four. The model was told to write at least one post for
   * every platform it was given — six of them — and then told the field could
   * only hold one of four, two of which it had just been briefed on being
   * absent. Derived from the constant now, so the two cannot drift apart.
   */
  it("names every platform the schema accepts, and no others", async () => {
    const source = await import("node:fs").then((fs) =>
      fs.readFileSync(new URL("../../lib/growth/pack.ts", import.meta.url), "utf8"),
    );

    const line = source
      .split("\n")
      .find((candidate) => candidate.includes("platform: exactly one of"));

    expect(line).toBeDefined();
    // Built from PACK_PLATFORMS rather than typed out.
    expect(line).toContain("PACK_PLATFORMS");
    expect(line).not.toMatch(/"linkedin"\s*,\s*"instagram"/);
  });
});

describe("parsePackOutput — how it fails", () => {
  it("names prose as invalid JSON", () => {
    try {
      parsePackOutput("Sure! Here are some posts for you:");
      throw new Error("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(UnparseablePackError);
      expect((error as UnparseablePackError).reason).toBe("invalid_json");
    }
  });

  it("names a cut-off response as truncated, not as a bad answer", () => {
    try {
      parsePackOutput('{"angles":[{"angle":"Show the wo', { truncated: true });
      throw new Error("should have thrown");
    } catch (error) {
      expect((error as UnparseablePackError).reason).toBe("truncated");
    }
  });

  it("refuses a pack with too few usable posts, and says how few", () => {
    try {
      parsePackOutput(output(Array.from({ length: MIN_PACK_POSTS - 1 }, () => post())));
      throw new Error("should have thrown");
    } catch (error) {
      const failure = error as UnparseablePackError;
      expect(failure.reason).toBe("too_few_posts");
      expect(failure.counts.posts).toBe(MIN_PACK_POSTS - 1);
    }
  });

  it("refuses a pack with no usable angle", () => {
    const text = JSON.stringify({ angles: [{}], posts: Array.from({ length: 6 }, () => post()) });

    try {
      parsePackOutput(text);
      throw new Error("should have thrown");
    } catch (error) {
      expect((error as UnparseablePackError).reason).toBe("no_angles");
    }
  });

  it("carries no model text on the error, only counts", () => {
    try {
      parsePackOutput(output([post({ script: "a secret from the user's page" })]));
      throw new Error("should have thrown");
    } catch (error) {
      expect(JSON.stringify(error as UnparseablePackError)).not.toContain("secret");
    }
  });
});

describe("normalizePost — hashtags said once", () => {
  it("folds a trailing hashtag line into the hashtag list", () => {
    const result = normalizePost(
      post({ script: "The body.\n\n#EdTech #AI", hashtags: ["#EdTech"] }),
    );

    expect(result.script).toBe("The body.");
    expect(result.hashtags).toEqual(["#EdTech", "#AI"]);
  });

  it("leaves a body that merely mentions a tag mid-sentence alone", () => {
    const result = normalizePost(post({ script: "We talk about #EdTech every day." }));

    expect(result.script).toBe("We talk about #EdTech every day.");
  });

  it("de-duplicates the list itself, keeping the first spelling", () => {
    const result = normalizePost(post({ hashtags: ["#EdTech", "#edtech", "#AI"] }));

    expect(result.hashtags).toEqual(["#EdTech", "#AI"]);
  });

  it("applies on the way in, so stored posts are already clean", () => {
    const posts = Array.from({ length: 5 }, () =>
      post({ script: "Body.\n#AI", hashtags: [] }),
    );
    const { pack } = parsePackOutput(output(posts));

    expect(pack.posts[0]?.script).toBe("Body.");
    expect(pack.posts[0]?.hashtags).toEqual(["#AI"]);
  });
});
