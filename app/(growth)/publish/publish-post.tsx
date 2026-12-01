"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Badge, FormError, FormSuccess, btnPrimary, rowClass } from "@/app/ui";

import {
  approvePostAction,
  publishPostAction,
  type InstantPublishState,
} from "./actions";

/**
 * One post on the Instant Publish screen.
 *
 * Two buttons at most, and only ever the one that is next: approve, then
 * publish. A founder should not have to understand draft statuses to get a post
 * out, so the status is spelled as a sentence and the action is whatever the
 * post is waiting for.
 */

export type PublishPostView = {
  id: string;
  topic: string;
  platform: string;
  status: string;
  body: string;
  publishable: boolean;
  /**
   * Why publishing to this platform is withheld on this deployment (7.1.0):
   * the connector is finished, and the platform has not approved this app to
   * use it on someone else's behalf yet. Null when publishing works, and also
   * null when there is no connector at all — `publishable` covers both, and
   * this field is what distinguishes them.
   */
  withheldReason: string | null;
  /**
   * Why this post cannot be published yet, when the reason is media its
   * platform requires and the post does not have (007). Null when the post is
   * fine. The sentence comes from the registry, so the screen and the
   * connector's refusal say the same words.
   */
  mediaReason: string | null;
};

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={btnPrimary}>
      {pending ? pendingLabel : label}
    </button>
  );
}

export function PublishPost({
  post,
  accountId,
  accountName,
}: {
  post: PublishPostView;
  /** The connected account to publish to, or null when none is connected yet. */
  accountId: string | null;
  accountName: string | null;
}) {
  const [approveState, approve] = useActionState<InstantPublishState, FormData>(
    approvePostAction,
    {},
  );
  const [publishState, publish] = useActionState<InstantPublishState, FormData>(
    publishPostAction,
    {},
  );

  const state = publishState.error || publishState.done ? publishState : approveState;
  const awaitingApproval = post.status === "awaiting_approval" || post.status === "draft";
  const approved = post.status === "approved";
  // A post missing the media its platform requires is certain to be refused,
  // so it is not offered an Approve or a Publish button at all (007).
  const ready = post.publishable && !post.mediaReason;

  return (
    <li className={rowClass}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge>
          <span className="uppercase tracking-wide">{post.platform}</span>
        </Badge>
        {!post.publishable && (
          <Badge tone="warn">
            {post.withheldReason
              ? `Awaiting ${post.platform} approval — copy it out for now`
              : `Draft only until ${post.platform} publishing is live`}
          </Badge>
        )}
        {post.publishable && post.mediaReason && (
          <Badge tone="warn">Needs media before it can be sent</Badge>
        )}
      </div>

      <p className="mt-3 text-sm font-medium">{post.topic}</p>
      {/* The body someone is about to publish, on its own surface — the same
          treatment the post gets on Results, so the two screens show the same
          thing the same way. */}
      <p className="mt-2 whitespace-pre-line rounded-lg border border-line bg-ground p-3.5 text-sm leading-relaxed">
        {post.body}
      </p>

      <div className="mt-3 flex flex-col gap-2">
        <FormError message={state.error} />
        <FormSuccess message={state.done} />
      </div>

      {post.withheldReason && (
        /* The full sentence, here on the post someone is trying to send — the
           same treatment `mediaReason` gets below, because the two are the same
           kind of news: this post is yours to copy, and here is why. */
        <p className="mt-3 rounded-lg border border-line bg-ground p-3 text-sm text-muted">
          {post.withheldReason}
        </p>
      )}

      {post.publishable && post.mediaReason && (
        <p className="mt-3 rounded-lg border border-line bg-ground p-3 text-sm text-muted">
          {post.mediaReason}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {awaitingApproval && ready && (
          <form action={approve}>
            <input type="hidden" name="draft_id" value={post.id} />
            <Submit label="Approve" pendingLabel="Approving…" />
          </form>
        )}

        {approved && ready && accountId && (
          <form action={publish}>
            <input type="hidden" name="draft_id" value={post.id} />
            <input type="hidden" name="account_id" value={accountId} />
            <Submit
              label={accountName ? `Publish to ${accountName}` : "Publish"}
              pendingLabel="Publishing…"
            />
          </form>
        )}

        {approved && ready && !accountId && (
          <p className="text-sm text-muted">Approved. Connect a channel above to send it.</p>
        )}

        {post.status === "published" && <p className="text-sm text-muted">Published.</p>}

        {awaitingApproval && !post.publishable && (
          <p className="text-sm text-muted">
            Edit it on Results and copy it out by hand — nothing here can post it yet.
          </p>
        )}

        {awaitingApproval && post.publishable && post.mediaReason && (
          <a href="/results" className="text-sm font-medium text-accent underline underline-offset-2">
            Add it on Results
          </a>
        )}
      </div>
    </li>
  );
}
