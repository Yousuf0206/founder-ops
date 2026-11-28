import { afterEach, describe, expect, it, vi } from "vitest";

import {
  hasLiveConnector,
  isPublishWithheld,
  LIVE_PUBLISH_PLATFORMS,
  publishWithheldPlatforms,
  publishWithheldReason,
} from "@/lib/connectors/registry";
import { isPublishablePlatform } from "@/lib/growth/pack";

/**
 * 7.1.0 — publishing withheld pending a platform's approval.
 *
 * The behaviour under test is a release valve, not a feature: a connector can
 * be finished and still unfit to offer a stranger, because TikTok and YouTube
 * both force an unaudited app's posts private. YouTube does it silently, which
 * is the dangerous one — the upload answers 200 with a real video id and the
 * video is visible to nobody.
 *
 * So these tests pin three things:
 *   1. the env parsing, because a typo in a comma-separated list must fail
 *      closed-ish (withhold nothing) rather than crash a page;
 *   2. that withholding flows through the ONE gate the screens read, so a
 *      withheld platform cannot be publishable in the UI and withheld in the
 *      data; and
 *   3. that the connector still exists while withheld — the whole point of
 *      doing this by configuration instead of by deleting code.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("publishWithheldPlatforms — reading the env", () => {
  it("withholds nothing when the variable is unset", () => {
    expect(publishWithheldPlatforms({})).toEqual([]);
  });

  it("withholds nothing when the variable is empty or just separators", () => {
    expect(publishWithheldPlatforms({ PUBLISH_WITHHELD: "" })).toEqual([]);
    expect(publishWithheldPlatforms({ PUBLISH_WITHHELD: "   " })).toEqual([]);
    expect(publishWithheldPlatforms({ PUBLISH_WITHHELD: ",,," })).toEqual([]);
  });

  it("reads one platform", () => {
    expect(publishWithheldPlatforms({ PUBLISH_WITHHELD: "youtube" })).toEqual(["youtube"]);
  });

  it("reads several, and forgives the spacing and casing a human types", () => {
    expect(
      publishWithheldPlatforms({ PUBLISH_WITHHELD: " YouTube , TikTok ,, instagram " }),
    ).toEqual(["youtube", "tiktok", "instagram"]);
  });

  it("ignores a name that is not a platform rather than throwing", () => {
    // A typo withholds nothing real; it must not take a page down.
    expect(publishWithheldPlatforms({ PUBLISH_WITHHELD: "youtubee" })).toEqual(["youtubee"]);
    expect(isPublishWithheld("youtube", { PUBLISH_WITHHELD: "youtubee" })).toBe(false);
  });
});

describe("isPublishWithheld", () => {
  it("is true only for a named platform", () => {
    const env = { PUBLISH_WITHHELD: "youtube,tiktok" };
    expect(isPublishWithheld("youtube", env)).toBe(true);
    expect(isPublishWithheld("tiktok", env)).toBe(true);
    expect(isPublishWithheld("linkedin", env)).toBe(false);
    expect(isPublishWithheld("x", env)).toBe(false);
  });

  it("matches however the caller cased it", () => {
    expect(isPublishWithheld("YouTube", { PUBLISH_WITHHELD: "youtube" })).toBe(true);
  });
});

describe("publishWithheldReason — one sentence, said the same way everywhere", () => {
  it("is null when the platform is not withheld", () => {
    expect(publishWithheldReason("youtube", {})).toBeNull();
    expect(publishWithheldReason("linkedin", { PUBLISH_WITHHELD: "youtube" })).toBeNull();
  });

  it("names the private-video trap for YouTube, because that is the whole reason", () => {
    const reason = publishWithheldReason("youtube", { PUBLISH_WITHHELD: "youtube" });
    expect(reason).toBeTruthy();
    expect(reason).toMatch(/private/i);
    expect(reason).toMatch(/audit/i);
  });

  it("names the private-post trap for TikTok", () => {
    const reason = publishWithheldReason("tiktok", { PUBLISH_WITHHELD: "tiktok" });
    expect(reason).toMatch(/private/i);
    expect(reason).toMatch(/audit/i);
  });

  it("tells a founder what to do instead, on every platform it covers", () => {
    for (const platform of LIVE_PUBLISH_PLATFORMS) {
      const reason = publishWithheldReason(platform, { PUBLISH_WITHHELD: platform });
      // "Copy ... yourself" is the fallback that always works, and 005 made it
      // the default outcome. A withheld platform must still point at it.
      expect(reason, platform).toMatch(/copy/i);
    }
  });

  it("falls back to a usable sentence for a platform it has no words for", () => {
    const reason = publishWithheldReason("mastodon", { PUBLISH_WITHHELD: "mastodon" });
    expect(reason).toMatch(/mastodon/);
    expect(reason).toMatch(/copy/i);
  });
});

describe("the gate the screens read", () => {
  it("makes a withheld platform unpublishable", () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube,tiktok");
    expect(isPublishablePlatform("youtube")).toBe(false);
    expect(isPublishablePlatform("tiktok")).toBe(false);
  });

  it("leaves every other platform alone", () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");
    expect(isPublishablePlatform("linkedin")).toBe(true);
    expect(isPublishablePlatform("facebook")).toBe(true);
    expect(isPublishablePlatform("instagram")).toBe(true);
    expect(isPublishablePlatform("x")).toBe(true);
    expect(isPublishablePlatform("tiktok")).toBe(true);
  });

  it("publishes everything when nothing is withheld — the default", () => {
    vi.stubEnv("PUBLISH_WITHHELD", "");
    for (const platform of LIVE_PUBLISH_PLATFORMS) {
      expect(isPublishablePlatform(platform), platform).toBe(true);
    }
  });

  it("keeps the connector while withholding the publish", () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");
    // This is the distinction the mechanism exists for. The connector is
    // present, so Connect still works and the day the audit clears is an env
    // change rather than a revert; only publishing is off.
    expect(hasLiveConnector("youtube")).toBe(true);
    expect(isPublishablePlatform("youtube")).toBe(false);
  });

  it("withholding every platform leaves a product that still works, by copy", () => {
    vi.stubEnv("PUBLISH_WITHHELD", LIVE_PUBLISH_PLATFORMS.join(","));
    for (const platform of LIVE_PUBLISH_PLATFORMS) {
      expect(isPublishablePlatform(platform), platform).toBe(false);
      expect(hasLiveConnector(platform), platform).toBe(true);
      expect(publishWithheldReason(platform), platform).toMatch(/copy/i);
    }
  });
});
