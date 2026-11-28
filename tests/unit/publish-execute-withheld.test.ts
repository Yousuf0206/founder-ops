import { randomBytes } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { encryptToken, tokenContext } from "@/lib/connectors/tokens";

/**
 * 7.1.0 — the execute path refuses a withheld platform.
 *
 * `tests/unit/publish-withheld.test.ts` pins the gate the SCREENS read. This
 * file pins the other half of the pair, and it is the half that matters most:
 * the screens hiding a button is a courtesy, and `executePublishJob()` refusing
 * is the guarantee.
 *
 * The paths that reach here without passing a screen are the reason it exists —
 * a job enqueued before the platform was withheld, an auto-mode rule, or a
 * scheduled post whose cron run lands after the flag flips. Each one arrives at
 * `publishVia()` with a valid claim and a decryptable token, and must still not
 * reach the platform.
 *
 * So the assertion that carries the weight is not the returned message. It is
 * `expect(publishToYouTube).not.toHaveBeenCalled()` — proof that nothing left
 * this machine.
 */

const KEY = randomBytes(32);
const KEY_B64 = KEY.toString("base64");
const WORKSPACE = "11111111-1111-4111-8111-111111111111";
const ACCOUNT = "22222222-2222-4222-8222-222222222222";
const JOB = "33333333-3333-4333-8333-333333333333";

/*
 * Hoisted so the vi.mock factories below can close over them: vi.mock is
 * lifted above the imports, and a factory referencing an ordinary const would
 * read it before initialisation.
 */
const h = vi.hoisted(() => ({
  publishToYouTube: vi.fn(),
  publishToLinkedIn: vi.fn(),
  rpc: vi.fn(),
  account: {
    platform: "youtube",
    external_account_id: "UC_channel",
  } as { platform: string; external_account_id: string },
}));

vi.mock("@/lib/connectors/youtube/publish", () => ({ publishToYouTube: h.publishToYouTube }));
vi.mock("@/lib/connectors/linkedin/publish", () => ({ publishToLinkedIn: h.publishToLinkedIn }));

// Email is best-effort and irrelevant here; unconfigured is the quiet path.
vi.mock("@/lib/email/notify", () => ({
  isEmailConfigured: () => false,
  notifyTeamMember: vi.fn(),
}));

vi.mock("@/lib/db/server", () => ({
  createSupabaseAdminClient: () => ({
    rpc: h.rpc,
    from: (table: string) => {
      const builder: Record<string, unknown> = {};
      const chain = () => builder;
      Object.assign(builder, {
        select: chain,
        eq: chain,
        update: chain,
        single: async () => ({ data: rowFor(table), error: null }),
        maybeSingle: async () => ({ data: rowFor(table), error: null }),
      });
      return builder;
    },
  }),
}));

function rowFor(table: string) {
  if (table === "publish_jobs") {
    return { id: JOB, workspace_id: WORKSPACE, platform: h.account.platform, body_snapshot: {} };
  }
  if (table === "connected_accounts") {
    return {
      id: ACCOUNT,
      workspace_id: WORKSPACE,
      platform: h.account.platform,
      external_account_id: h.account.external_account_id,
      display_name: "A channel",
      // Sealed for real, with a real key, so the test gets through
      // `freshAccessToken` the way a live job does rather than past a mock of
      // it. `expires_at: null` keeps it out of the refresh branch.
      access_token_encrypted: encryptForTest("live-access-token"),
      refresh_token_encrypted: null,
      expires_at: null,
    };
  }
  return null;
}

/**
 * Sealed with the same key the module under test loads from the env.
 *
 * The key is passed explicitly rather than read from `process.env` here, so
 * this does not depend on when vi.stubEnv ran relative to the import.
 */
function encryptForTest(value: string) {
  return encryptToken(
    value,
    tokenContext(WORKSPACE, h.account.platform, h.account.external_account_id),
    KEY,
  );
}

/** A claim that says "publish this", which is the only interesting case here. */
function claimGranted() {
  h.rpc.mockImplementation(async (name: string) => {
    if (name === "claim_publish_job") {
      return {
        data: {
          action: "publish",
          workspace_id: WORKSPACE,
          account_id: ACCOUNT,
          platform: h.account.platform,
        },
        error: null,
      };
    }
    return { data: null, error: null };
  });
}

function rpcCall(name: string) {
  return h.rpc.mock.calls.find((call) => call[0] === name);
}

async function execute() {
  // Imported inside each test so the module reads the env stubbed for that one.
  const { executePublishJob } = await import("@/lib/publish/execute");
  return executePublishJob(JOB);
}

beforeEach(() => {
  vi.resetModules();
  h.publishToYouTube.mockReset();
  h.publishToLinkedIn.mockReset();
  h.rpc.mockReset();
  h.account = { platform: "youtube", external_account_id: "UC_channel" };
  vi.stubEnv("CONNECTOR_TOKEN_KEY", KEY_B64);
  claimGranted();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("executePublishJob — a withheld platform never reaches the platform", () => {
  it("does not call the connector", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");

    await execute();

    expect(h.publishToYouTube).not.toHaveBeenCalled();
  });

  it("reports failed, with the reason a founder would be shown", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");

    const outcome = await execute();

    expect(outcome.result).toBe("failed");
    expect(outcome.message).toMatch(/private/i);
    expect(outcome.message).toMatch(/audit/i);
    expect(outcome.permalink).toBeUndefined();
  });

  it("says the same words the screens say, rather than a near-miss", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");
    const { publishWithheldReason } = await import("@/lib/connectors/registry");

    const outcome = await execute();

    expect(outcome.message).toBe(publishWithheldReason("youtube"));
  });

  it("closes the job as not published, with the withheld reason recorded", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");
    const { publishWithheldReason } = await import("@/lib/connectors/registry");

    await execute();

    const finish = rpcCall("finish_publish_job");
    expect(finish).toBeTruthy();
    // `p_error` is asserted, not just `p_published: false`. Without it this
    // test passed with the guard deleted: an unmocked connector returns
    // undefined, reading its receipt throws, and the job closes as failed for
    // an entirely different reason. The recorded message is what tells the two
    // apart.
    expect(finish![1]).toMatchObject({
      p_job_id: JOB,
      p_published: false,
      p_error: publishWithheldReason("youtube"),
    });
  });

  it("does not blame the account, because nothing is wrong with it", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");
    const { publishWithheldReason } = await import("@/lib/connectors/registry");

    const outcome = await execute();

    // `misconfigured`, not `token_revoked`: marking the account expired would
    // send the owner to reconnect a healthy account, and reconnecting would not
    // help. The message is asserted alongside it so this stays tied to the
    // guard rather than passing for any failure that spares the account.
    expect(outcome.message).toBe(publishWithheldReason("youtube"));
    expect(rpcCall("mark_account_expired")).toBeUndefined();
  });

  it("refuses before a token is spent — no refresh, no platform call", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "youtube");

    await execute();

    // A YouTube refresh would hit Google. The guard sits above it.
    expect(h.publishToYouTube).not.toHaveBeenCalled();
    expect(rpcCall("finish_publish_job")![1]).toMatchObject({ p_published: false });
  });
});

describe("executePublishJob — withholding is narrow", () => {
  it("publishes normally when nothing is withheld (the positive control)", async () => {
    vi.stubEnv("PUBLISH_WITHHELD", "");
    h.publishToYouTube.mockResolvedValue({
      externalId: "vid123",
      permalink: "https://www.youtube.com/watch?v=vid123",
    });

    const outcome = await execute();

    expect(h.publishToYouTube).toHaveBeenCalledTimes(1);
    expect(outcome.result).toBe("published");
    expect(outcome.permalink).toBe("https://www.youtube.com/watch?v=vid123");
    expect(rpcCall("finish_publish_job")![1]).toMatchObject({ p_published: true });
  });

  it("withholding one platform does not withhold another", async () => {
    h.account = { platform: "linkedin", external_account_id: "member-1" };
    vi.stubEnv("PUBLISH_WITHHELD", "youtube,tiktok");
    h.publishToLinkedIn.mockResolvedValue({
      externalId: "urn:li:share:1",
      permalink: "https://www.linkedin.com/feed/update/urn:li:share:1",
    });

    const outcome = await execute();

    expect(h.publishToLinkedIn).toHaveBeenCalledTimes(1);
    expect(outcome.result).toBe("published");
  });

  it("withholds every named platform, not just the first", async () => {
    h.account = { platform: "tiktok", external_account_id: "open-id-1" };
    vi.stubEnv("PUBLISH_WITHHELD", "youtube,tiktok");

    const outcome = await execute();

    expect(outcome.result).toBe("failed");
    expect(outcome.message).toMatch(/TikTok/);
    expect(h.publishToYouTube).not.toHaveBeenCalled();
  });
});
