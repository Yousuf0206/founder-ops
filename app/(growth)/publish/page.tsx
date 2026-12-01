import Link from "next/link";
import { redirect } from "next/navigation";

import { getOpsSession, isOwner } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { platformLabel } from "@/lib/content/platforms";
import { isPublishablePlatform } from "@/lib/growth/pack";
import { platformConfigured } from "@/lib/connectors/configured";
import {
  hasRequiredMedia,
  LIVE_PUBLISH_PLATFORMS,
  mediaRequirementReason,
  publishWithheldReason,
} from "@/lib/connectors/registry";
import type { PublishJobStatus } from "@/lib/publish/state";
import {
  Badge,
  Card,
  EmptyState,
  Note,
  PageHeader,
  Section,
  btnPrimary,
  rowClass,
} from "@/app/ui";
import { PublishPost, type PublishPostView } from "./publish-post";
import { RetryJob } from "./retry-job";

/**
 * Publish — destination 4 of 5 (004 T-4.3, SC-05).
 *
 * Until this existed, the Instant nav's Publish entry rendered the ops job
 * board in the ops shell: a founder three screens into their first run was
 * dropped into an operator console with thirteen nav items. Constitution R2
 * says the primary path is five screens; this is the fourth.
 *
 * It is NOT a second publish implementation. Connect, approve, enqueue and
 * execute are the existing paths (`/api/ops/connections/:platform`,
 * `decide_on_draft()`, `enqueue_publish_job()`, `executePublishJob()`), so the
 * cap, the forbidden check on the final body and the idempotent retry behave
 * identically here and on the ops board. What differs is what is shown: this
 * workspace's pack posts and their receipts, and nothing else.
 *
 * The full board — schedules, auto rules, every platform target, cancel — stays
 * at /advanced/publish for whoever wants it.
 */

export const metadata = {
  title: "Publish — Lumo Grow",
};

/** Job status → the tone it is read with. `published` is the only good one. */
function receiptTone(status: PublishJobStatus) {
  if (status === "published") return "success" as const;
  if (status === "failed") return "danger" as const;
  if (status === "blocked") return "warn" as const;
  if (status === "publishing") return "info" as const;
  if (status === "cancelled") return "neutral" as const;
  return "pending" as const;
}

type JobRow = {
  id: string;
  draft_id: string;
  status: PublishJobStatus;
  platform: string;
  permalink: string | null;
  platform_error: string | null;
  created_at: string;
  content_drafts: { topic: string } | null;
};

type DraftRow = {
  id: string;
  topic: string;
  platform: string;
  status: string;
  payload_json: unknown;
};

/**
 * The body a founder is approving, assembled from the stored payload.
 *
 * This is for reading, not for publishing: the connector composes the real body
 * from the same payload at send time, so nothing shown here can change what
 * goes out.
 */
function previewBody(payload: unknown): string {
  const record = (payload ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof record[key] === "string" ? (record[key] as string) : "");
  const hashtags = Array.isArray(record.hashtags)
    ? (record.hashtags as unknown[]).filter((tag): tag is string => typeof tag === "string")
    : [];

  return [text("hook"), text("script"), text("cta"), hashtags.join(" ")]
    .filter((part) => part.trim().length > 0)
    .join("\n\n");
}

export default async function InstantPublishPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const session = await getOpsSession();

  // Nothing has been analysed, so there is nothing to publish. Start owns that.
  if (!session) redirect("/start");

  const params = await searchParams;
  const workspaceId = session.activeWorkspace.workspaceId;
  const supabase = await createSupabaseServerClient();

  const [{ data: accounts }, { data: draftData }, { data: jobData }, { data: workspace }, { data: used }] =
    await Promise.all([
      supabase
        .from("connected_accounts")
        .select("id, platform, display_name")
        .eq("workspace_id", workspaceId)
        .is("revoked_at", null)
        .eq("status", "active")
        .order("created_at", { ascending: true }),
      supabase
        .from("content_drafts")
        .select("id, topic, platform, status, payload_json")
        .eq("workspace_id", workspaceId)
        .in("status", ["draft", "awaiting_approval", "approved"])
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("publish_jobs")
        .select(
          "id, draft_id, status, platform, permalink, platform_error, created_at, content_drafts (topic)",
        )
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("workspaces")
        .select("daily_publish_cap")
        .eq("id", workspaceId)
        .maybeSingle(),
      supabase.rpc("publishes_used_today", { target_workspace: workspaceId }),
    ]);

  const connected = accounts ?? [];

  /*
   * 006: a post goes to the account for ITS OWN platform.
   *
   * Until this milestone there was one connector, so "the first active account"
   * was both the only target and the right one. With four, that shortcut would
   * have published an Instagram caption through a LinkedIn profile the first
   * time a founder connected both — the kind of mistake that is unrecoverable
   * and public. The platform on the post is now what chooses the account, and a
   * post whose platform is not connected simply has no publish button.
   */
  const accountFor = new Map<string, (typeof connected)[number]>();
  for (const account of connected) {
    if (isPublishablePlatform(account.platform) && !accountFor.has(account.platform)) {
      accountFor.set(account.platform, account);
    }
  }
  const target = connected.find((a) => isPublishablePlatform(a.platform)) ?? null;

  const posts: PublishPostView[] = ((draftData ?? []) as DraftRow[]).map((draft) => {
    /*
     * 007: three platforms cannot publish the words alone — Instagram needs an
     * image, YouTube a video, TikTok either. The check happens HERE, before the
     * Approve button exists, because the alternative is a founder approving a
     * post and then being refused by the platform for something they could have
     * fixed in ten seconds on the Results screen.
     *
     * The connectors enforce the same rule regardless. This is the courtesy;
     * that is the guarantee.
     */
    const payload = (draft.payload_json ?? {}) as Record<string, unknown>;
    const url = (key: string) => (typeof payload[key] === "string" ? (payload[key] as string) : "");
    const mediaReady = hasRequiredMedia(draft.platform, {
      imageUrl: url("image_url"),
      videoUrl: url("video_url"),
    });

    return {
      id: draft.id,
      topic: draft.topic,
      platform: draft.platform,
      status: draft.status,
      body: previewBody(draft.payload_json),
      publishable: isPublishablePlatform(draft.platform),
      // 7.1.0 — see the registry. Null unless this deployment withholds the
      // platform, so the screen can say which kind of "not yet" this is.
      withheldReason: publishWithheldReason(draft.platform),
      mediaReason: mediaReady ? null : mediaRequirementReason(draft.platform),
    };
  });

  const jobs = (jobData ?? []) as unknown as JobRow[];
  const cap = (workspace as { daily_publish_cap?: number } | null)?.daily_publish_cap ?? null;
  const usedToday = typeof used === "number" ? used : null;
  const canConnect = isOwner(session.activeWorkspace.role);

  /*
   * Networks this server could connect and this workspace has not. Configured
   * is checked here rather than on the click, so a founder is never sent to a
   * platform round trip that ends in "not configured on the server".
   */
  const connectable = LIVE_PUBLISH_PLATFORMS.filter(
    (platform) => platformConfigured(platform) && !accountFor.has(platform),
  );

  return (
    <div>
      <PageHeader
        title="Publish"
        lead="Approve the words, then send them. Every attempt leaves a receipt below."
        actions={
          cap !== null && usedToday !== null ? (
            /*
             * The daily cap, as a budget rather than a footnote. It turns
             * amber on the last post and red once spent, because a founder who
             * cannot work out why Publish stopped responding is looking at a
             * cap they never saw.
             */
            <Badge
              tone={usedToday >= cap ? "danger" : usedToday >= cap - 1 ? "warn" : "neutral"}
            >
              {usedToday} of {cap} sent today
            </Badge>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3">
        {params.error && <Note tone="danger" role="alert">{params.error}</Note>}
        {params.connected && (
          <Note tone="success">Connected {params.connected}.</Note>
        )}
      </div>

      {/* 1 — the channel. Nothing can ship without one, so it comes first. */}
      <Card className="mt-6">
        {target ? (
          <>
            <p className="text-sm">
              Publishing to{" "}
              <span className="font-medium">
                {[...accountFor.values()]
                  .map((account) => account.display_name || platformLabel(account.platform))
                  .join(", ")}
              </span>
              {" · "}
              <Link href="/settings/connections" className="text-muted underline">
                manage
              </Link>
            </p>
            {canConnect && connectable.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span>Also connect:</span>
                {connectable.map((platform) => (
                  <a
                    key={platform}
                    href={`/api/ops/connections/${platform}?from=instant`}
                    className="underline"
                  >
                    {platformLabel(platform)}
                  </a>
                ))}
              </p>
            )}
          </>
        ) : canConnect ? (
          <>
            <p className="text-sm font-medium">Connect a channel</p>
            <p className="mt-1 text-sm text-muted">
              One account is enough to finish the loop. Your tokens stay on our server and
              never reach the browser.
            </p>
            {connectable.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No network is configured on this server yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {connectable.map((platform) => (
                  // Plain anchors: these start redirect flows and must never be prefetched.
                  <a
                    key={platform}
                    href={`/api/ops/connections/${platform}?from=instant`}
                    className={btnPrimary}
                  >
                    Connect {platformLabel(platform)}
                  </a>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">
            No channel is connected yet, and only a workspace owner can connect one.
          </p>
        )}
      </Card>

      {/* 2 — the posts, each showing only the action it is waiting for. */}
      <Section title="Your posts">
        {posts.length === 0 ? (
          <EmptyState>
            No posts are waiting.{" "}
            <Link href="/results" className="font-medium text-accent underline">
              Write some posts
            </Link>{" "}
            and they appear here.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {posts.map((post) => (
              <PublishPost
                key={post.id}
                post={post}
                accountId={accountFor.get(post.platform)?.id ?? null}
                accountName={
                  accountFor.get(post.platform)?.display_name ||
                  (accountFor.has(post.platform) ? platformLabel(post.platform) : null)
                }
              />
            ))}
          </ul>
        )}
      </Section>

      {/* 3 — the receipt. The thing SC-05 actually asks for. */}
      <Section title="Receipts">
        {jobs.length === 0 ? (
          <EmptyState>Nothing has been sent yet.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className={`${rowClass} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {job.content_drafts?.topic ?? "Untitled post"}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge tone={receiptTone(job.status)}>{job.status}</Badge>
                    <span>{platformLabel(job.platform)}</span>
                    {job.platform_error && (
                      <span className="text-danger">{job.platform_error}</span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {job.permalink && (
                    <a
                      href={job.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-accent underline underline-offset-2"
                    >
                      View post
                    </a>
                  )}
                  {(job.status === "failed" || job.status === "blocked") && (
                    <RetryJob jobId={job.id} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <p className="mt-8 text-xs text-muted">
        Schedules, auto rules and every platform target live in{" "}
        <Link href="/advanced/publish" className="underline">
          Advanced → Publish
        </Link>
        .
      </p>
    </div>
  );
}
