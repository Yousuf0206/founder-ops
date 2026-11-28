import "server-only";

import { contentPayloadSchema, type ContentPayload } from "@/lib/ai/content";
import { ConnectorError } from "@/lib/connectors/errors";
import { publishWithheldReason } from "@/lib/connectors/registry";
import { publishToLinkedIn } from "@/lib/connectors/linkedin/publish";
import { publishToFacebookPage, publishToInstagram } from "@/lib/connectors/meta/publish";
import { publishToTikTok } from "@/lib/connectors/tiktok/publish";
import { refreshTikTokToken } from "@/lib/connectors/tiktok/oauth";
import { publishToX } from "@/lib/connectors/x/publish";
import { refreshXToken } from "@/lib/connectors/x/oauth";
import { publishToYouTube } from "@/lib/connectors/youtube/publish";
import { refreshYouTubeToken } from "@/lib/connectors/youtube/oauth";
import { decryptToken, encryptToken, TokenDecryptError, tokenContext } from "@/lib/connectors/tokens";
import { createSupabaseAdminClient } from "@/lib/db/server";
import { isEmailConfigured, notifyTeamMember } from "@/lib/email/notify";

/**
 * THE only path to a platform write (002 T2.8, FR-P-009).
 * scripts/check-publish-guards.mjs fails the build if any other module imports
 * a connector's publish function.
 *
 * Order, every time, in every mode:
 *   1. claim_publish_job()  — re-checks account, mode, claims on the final body,
 *                             and reserves the publish cap under a lock
 *   2. decrypt the token    — here and nowhere else
 *   3. the platform call
 *   4. finish_publish_job() — the receipt (idempotency anchor) or the error
 *
 * Runs with the service role because the cron runner has no session. It never
 * takes a body or target from its caller — only a job id, whose contents were
 * fixed when a reviewer (or, in Phase 3, a rule) enqueued it.
 */

export type ExecuteOutcome = {
  jobId: string;
  result: "published" | "failed" | "blocked" | "skipped" | "reconciled";
  message?: string;
  permalink?: string;
};

type Admin = ReturnType<typeof createSupabaseAdminClient>;

type PublishInput = { accessToken: string; externalAccountId: string; payload: ContentPayload };

/**
 * The one place a platform is chosen (006).
 *
 * `external_account_id` means a different thing per platform — a LinkedIn
 * member, a Facebook Page, an Instagram professional account, an X user — and
 * each connector names it for what it is rather than taking an anonymous id,
 * so a row stored for one platform cannot quietly publish through another.
 */
async function publishVia(platform: string, input: PublishInput) {
  /*
   * Publishing withheld by configuration (7.1.0) is refused here, before any
   * token is spent and before any platform call.
   *
   * The screens already hide the buttons — `isPublishablePlatform` is false for
   * a withheld platform, so no Approve and no Publish appear. This is the other
   * half of that pair, and it is the half that is a guarantee rather than a
   * courtesy: a job enqueued before the platform was withheld, an auto-mode
   * rule, a scheduled post whose cron run comes after the flag flips, or a
   * direct call all arrive here. A withheld platform that published on any of
   * those paths would be the bug this whole mechanism exists to prevent.
   *
   * `misconfigured` is the right kind: it is our side, it is fixed by changing
   * an env var, and `rejected` would wrongly blame the platform.
   */
  const withheld = publishWithheldReason(platform);
  if (withheld) throw new ConnectorError("misconfigured", withheld);

  switch (platform) {
    case "linkedin":
      return publishToLinkedIn({
        accessToken: input.accessToken,
        memberId: input.externalAccountId,
        payload: input.payload,
      });
    case "facebook":
      return publishToFacebookPage({
        accessToken: input.accessToken,
        pageId: input.externalAccountId,
        payload: input.payload,
      });
    case "instagram":
      return publishToInstagram({
        accessToken: input.accessToken,
        igUserId: input.externalAccountId,
        payload: input.payload,
      });
    case "x":
      return publishToX({ accessToken: input.accessToken, payload: input.payload });
    case "tiktok":
      return publishToTikTok({
        accessToken: input.accessToken,
        openId: input.externalAccountId,
        payload: input.payload,
      });
    case "youtube":
      return publishToYouTube({
        accessToken: input.accessToken,
        channelId: input.externalAccountId,
        payload: input.payload,
      });
    default:
      throw new ConnectorError("misconfigured", `There is no publish connector for ${platform} yet.`);
  }
}

type AccountRow = {
  id: string;
  workspace_id: string;
  platform: string;
  external_account_id: string;
  display_name: string | null;
  access_token_encrypted: string | null;
  refresh_token_encrypted?: string | null;
  expires_at: string | null;
};

/** Refresh a little early, so a token does not die between here and the call. */
const REFRESH_WINDOW_MS = 5 * 60 * 1000;

/**
 * Platforms whose access tokens are shorter-lived than the gap between
 * approving a post and a cron run sending it, with the call that renews one
 * (006 for X; 007 adds the two video networks).
 *
 *   x        ~2 hours, refresh token ROTATES on use
 *   tiktok   ~2 hours, refresh token ROTATES on use
 *   youtube  ~1 hour, refresh token is long-lived and does NOT rotate
 *
 * LinkedIn and Meta are deliberately absent: their tokens last 60 days, so for
 * them an expired token really does mean "reconnect", and saying so is honest
 * rather than lazy. A platform missing from this map keeps that behaviour.
 */
type RefreshedTokens = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  refreshExpiresAt?: Date | null;
};

const TOKEN_REFRESHERS: Record<string, (refreshToken: string) => Promise<RefreshedTokens>> = {
  x: (refreshToken) => refreshXToken(refreshToken),
  tiktok: (refreshToken) => refreshTikTokToken(refreshToken),
  youtube: (refreshToken) => refreshYouTubeToken(refreshToken),
};

/**
 * Returns a usable access token, refreshing first when the platform needs it
 * (006).
 *
 * LinkedIn and Meta hand out tokens that outlive any single job — 60 days — so
 * for them an expired token genuinely means "reconnect". X, TikTok and YouTube
 * do not: their access tokens last an hour or two, which is shorter than the
 * gap between approving a post and a scheduled run sending it. Without a
 * refresh here, scheduled posting to those three would fail essentially always,
 * and the founder would be told to reconnect an account that is perfectly
 * healthy.
 *
 * X and TikTok rotate the refresh token on every use, so the new one is written
 * back before it is used. Losing that write means the next refresh fails, which
 * is why it happens before the publish rather than after it. Google does not
 * rotate and often returns no refresh token at all, so the stored one is kept
 * rather than overwritten with null.
 */
async function freshAccessToken(admin: Admin, account: AccountRow): Promise<string> {
  if (!account.access_token_encrypted) {
    throw new ConnectorError("token_revoked", "The account has no stored token. Reconnect it.");
  }

  const context = tokenContext(account.workspace_id, account.platform, account.external_account_id);
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : null;
  const expiringSoon = expiresAt !== null && expiresAt - Date.now() <= REFRESH_WINDOW_MS;

  const refresher = TOKEN_REFRESHERS[account.platform];

  if (refresher && expiringSoon && account.refresh_token_encrypted) {
    const refreshed = await refresher(decryptToken(account.refresh_token_encrypted, context));

    const { error } = await admin
      .from("connected_accounts")
      .update({
        access_token_encrypted: encryptToken(refreshed.accessToken, context),
        refresh_token_encrypted: refreshed.refreshToken
          ? encryptToken(refreshed.refreshToken, context)
          : account.refresh_token_encrypted,
        expires_at: refreshed.expiresAt?.toISOString() ?? null,
        ...(refreshed.refreshExpiresAt
          ? { refresh_expires_at: refreshed.refreshExpiresAt.toISOString() }
          : {}),
      })
      .eq("id", account.id);

    // A refreshed token that could not be stored still publishes this job, but
    // the next run would use the old rotated-away one. Say so loudly.
    if (error) {
      console.error(`Could not store the refreshed ${account.platform} token:`, error.message);
    }

    return refreshed.accessToken;
  }

  if (expiresAt !== null && expiresAt <= Date.now()) {
    throw new ConnectorError("token_revoked", "The account's access token has expired. Reconnect it.");
  }

  return decryptToken(account.access_token_encrypted, context);
}

/** FR-P-010a: failures the team must act on are never silent. Best-effort. */
async function notifyTeam(admin: Admin, workspaceId: string, subject: string, body: string) {
  if (!isEmailConfigured()) return;
  const { data: workspace } = await admin
    .from("workspaces")
    .select("name, notify_email")
    .eq("id", workspaceId)
    .maybeSingle();
  if (!workspace?.notify_email) return;

  try {
    await notifyTeamMember({
      to: workspace.notify_email,
      subject: `[${workspace.name}] ${subject}`,
      body,
    });
  } catch (error) {
    // A notification failure must not change the job's recorded outcome.
    console.error(error);
  }
}

export async function executePublishJob(jobId: string): Promise<ExecuteOutcome> {
  const admin = createSupabaseAdminClient();

  const { data: claimData, error: claimError } = await admin.rpc("claim_publish_job", { p_job_id: jobId });
  if (claimError) throw claimError;

  const claim = claimData as {
    action: "publish" | "blocked" | "skip" | "reconciled";
    reason?: string;
    workspace_id?: string;
    account_id?: string;
    platform?: string;
  };

  if (claim.action === "skip") return { jobId, result: "skipped", message: claim.reason };
  if (claim.action === "reconciled") return { jobId, result: "reconciled" };
  if (claim.action === "blocked") {
    await notifyTeam(admin, claim.workspace_id!, "A post was blocked", `A publish job was blocked: ${claim.reason}.`);
    return { jobId, result: "blocked", message: claim.reason };
  }

  const [{ data: job }, { data: account }] = await Promise.all([
    admin.from("publish_jobs").select("id, workspace_id, platform, body_snapshot").eq("id", jobId).single(),
    admin
      .from("connected_accounts")
      .select(
        "id, workspace_id, platform, external_account_id, display_name, access_token_encrypted, refresh_token_encrypted, expires_at",
      )
      .eq("id", claim.account_id!)
      .single(),
  ]);

  try {
    if (!job || !account) throw new ConnectorError("misconfigured", "The job or its account could not be loaded.");

    const accessToken = await freshAccessToken(admin, account as AccountRow);
    const payload = contentPayloadSchema.parse(job.body_snapshot);

    const receipt = await publishVia(account.platform, {
      accessToken,
      externalAccountId: account.external_account_id,
      payload,
    });

    const { error: finishError } = await admin.rpc("finish_publish_job", {
      p_job_id: jobId,
      p_published: true,
      p_external_id: receipt.externalId,
      // Nullable since 007: TikTok publishes asynchronously, so a post it has
      // accepted but not yet made public has a platform id and no link. The
      // receipt says what is true rather than inventing a URL.
      p_permalink: receipt.permalink,
    });
    if (finishError) throw finishError;

    return { jobId, result: "published", permalink: receipt.permalink ?? undefined };
  } catch (error) {
    const message =
      error instanceof ConnectorError || error instanceof TokenDecryptError
        ? error.message
        : "Publishing failed unexpectedly. The error was logged.";
    if (!(error instanceof ConnectorError) && !(error instanceof TokenDecryptError)) console.error(error);

    const credentialProblem =
      error instanceof TokenDecryptError || (error instanceof ConnectorError && error.kind === "token_revoked");

    if (credentialProblem && account) {
      await admin.rpc("mark_account_expired", { p_account_id: account.id, p_reason: message });
    }

    const { error: finishError } = await admin.rpc("finish_publish_job", {
      p_job_id: jobId,
      p_published: false,
      p_error: message,
    });
    if (finishError) console.error(finishError);

    if (credentialProblem || (error instanceof ConnectorError && error.kind === "outcome_unknown")) {
      await notifyTeam(
        admin,
        job?.workspace_id ?? claim.workspace_id!,
        credentialProblem ? "Reconnect an account to keep publishing" : "Check whether a post went out",
        `A publish job to ${account?.display_name || claim.platform} failed: ${message}`,
      );
    }

    return { jobId, result: "failed", message };
  }
}

/** Runs due jobs one at a time. One job's failure never stops the rest. */
export async function runDuePublishJobs(
  options: { limit?: number; workspaceId?: string } = {},
): Promise<ExecuteOutcome[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("due_publish_jobs", {
    p_limit: options.limit ?? 20,
    p_workspace: options.workspaceId ?? null,
  });
  if (error) throw error;

  const outcomes: ExecuteOutcome[] = [];
  for (const jobId of (data ?? []) as string[]) {
    try {
      outcomes.push(await executePublishJob(jobId));
    } catch (runError) {
      console.error(runError);
      outcomes.push({ jobId, result: "failed", message: "The runner could not process this job." });
    }
  }
  return outcomes;
}
