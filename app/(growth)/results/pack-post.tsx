"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import {
  Badge,
  Field,
  FormError,
  btnPrimary,
  btnSecondary,
  inputClass,
  rowClass,
  textareaClass,
} from "@/app/ui";

import { savePackPostAction, type PackState } from "./actions";
import { CopyPost, postText } from "./copy-post";

/**
 * One post on Results: readable, copyable, editable in place.
 *
 * Editing is inline and per post rather than one form for the whole pack: a
 * founder fixes one line in one post, and a single giant form would make them
 * re-submit five they had not touched, with every draft's version bumped.
 */

export type PackPostView = {
  id: string;
  topic: string;
  platform: string;
  status: string;
  hook: string;
  script: string;
  cta: string;
  hashtags: string[];
  angle: string;
  publishable: boolean;
  /**
   * Why publishing is withheld on this deployment, when it is (7.1.0). Null
   * either when publishing works or when the platform has no connector at all —
   * those are different sentences and `publishable` alone cannot tell them
   * apart.
   */
  withheldReason: string | null;
  /** Media fields this platform can actually use (007, lib/connectors/registry). */
  acceptsImage: boolean;
  acceptsVideo: boolean;
  imageUrl: string;
  videoUrl: string;
  /**
   * Why this post cannot be published yet, when what is missing is media its
   * platform requires: Instagram an image, YouTube a video, TikTok either.
   * Null when the post is ready. The sentence comes from the registry, so this
   * card and the connector's refusal say the same words.
   */
  mediaReason: string | null;
  edited: boolean;
};

export function PackPost({ post }: { post: PackPostView }) {
  const [editing, setEditing] = useState(false);
  const [state, formAction] = useActionState<PackState, FormData>(savePackPostAction, {});

  const locked = post.status === "approved" || post.status === "published";

  return (
    <li className={rowClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            <span className="uppercase tracking-wide">{post.platform}</span>
          </Badge>
          {!post.publishable && (
            /* Stated where it matters rather than discovered at the publish
               step. lib/connectors/registry.ts is what decides it — and which
               of the two reasons to give, because "no connector" and "waiting
               on the platform to approve us" are not the same admission. */
            <Badge tone="warn">
              {post.withheldReason
                ? `Copy only — awaiting ${post.platform} approval`
                : "Copy only — no publish connector for this network"}
            </Badge>
          )}
          {post.publishable && post.mediaReason && (
            /* 006 for Instagram, 007 for TikTok and YouTube: these platforms
               have no endpoint that publishes words alone. Saying so here, on
               the post, is the difference between a founder adding a URL and a
               founder meeting a platform refusal after approving. */
            <Badge tone="warn">
              {post.acceptsVideo && !post.acceptsImage
                ? "Needs a video to publish"
                : post.acceptsVideo
                  ? "Needs a video or image to publish"
                  : "Needs an image to publish"}
            </Badge>
          )}
          {post.edited && <span className="text-xs text-muted">edited</span>}
          {locked && (
            <Badge tone={post.status === "published" ? "info" : "success"}>
              {post.status}
            </Badge>
          )}
        </div>

        {!locked && (
          <button
            type="button"
            onClick={() => setEditing((value) => !value)}
            className={`${btnSecondary} px-3 py-1.5 text-xs`}
          >
            {editing ? "Cancel" : "Edit"}
          </button>
        )}
      </div>

      <h3 className="mt-3 text-base font-semibold">{post.topic}</h3>
      {post.angle && <p className="mt-1 text-xs text-muted">Angle: {post.angle}</p>}

      {editing ? (
        <form action={formAction} className="mt-4 flex flex-col gap-4">
          <input type="hidden" name="draft_id" value={post.id} />

          <EditField
            id={`topic-${post.id}`}
            label="Topic"
            name="topic"
            defaultValue={post.topic}
            maxLength={300}
          />
          <EditField
            id={`hook-${post.id}`}
            label="Hook"
            name="hook"
            defaultValue={post.hook}
            maxLength={2000}
          />

          <Field label="Post" htmlFor={`script-${post.id}`}>
            <textarea
              id={`script-${post.id}`}
              name="script"
              defaultValue={post.script}
              rows={8}
              maxLength={20000}
              className={textareaClass}
            />
          </Field>

          <EditField
            id={`cta-${post.id}`}
            label="Call to action"
            name="cta"
            defaultValue={post.cta}
            maxLength={500}
          />

          {post.acceptsVideo && (
            <EditField
              id={`video-${post.id}`}
              label="Video URL"
              name="video_url"
              defaultValue={post.videoUrl}
              maxLength={2000}
              help="A public link to the finished video. YouTube uploads it; TikTok fetches it itself, which means the link has to be on a domain verified in your TikTok app. Leave it empty and copy the script instead."
            />
          )}

          {post.acceptsImage && (
            <EditField
              id={`image-${post.id}`}
              label="Image URL"
              name="image_url"
              defaultValue={post.imageUrl}
              maxLength={2000}
              help={
                <>
                  {post.acceptsVideo
                    ? "Used instead of a video, as a photo post."
                    : "Instagram cannot publish a caption on its own."}{" "}
                  Paste a public link to the image — or leave it empty and copy the words
                  instead.
                </>
              }
            />
          )}

          <FormError message={state.error} />

          <Save onSaved={() => setEditing(false)} />
        </form>
      ) : (
        <div className="mt-3">
          <div className="flex flex-col gap-2 rounded-lg border border-line bg-ground p-3.5 text-sm leading-relaxed">
            {post.hook && <p className="font-medium">{post.hook}</p>}
            {post.script && <p className="whitespace-pre-wrap">{post.script}</p>}
            {post.cta && (
              <p>
                <span className="font-medium">CTA: </span>
                {post.cta}
              </p>
            )}
            {post.hashtags.length > 0 && (
              <p className="text-accent">{post.hashtags.join(" ")}</p>
            )}
          </div>

          {/* R7: Copy is the primary action on a post, on every post, whether or
              not the network it was written for can be published to. */}
          <div className="mt-3">
            <CopyPost text={postText(post)} />
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * A single-line edit field.
 *
 * It wraps the shared `Field` rather than being a second implementation of one.
 * It was called `Field` too, and it shadowed the shared primitive — which is
 * how five inputs on this card ended up on `bg-ground` with no focus border
 * while the rest of the app moved on. It also had no `id`, so none of its
 * labels were bound to a control: clicking "Hook" did nothing, and a screen
 * reader read the input unlabelled. The ids carry the post id because several
 * of these cards are open on one page at once.
 */
function EditField({
  id,
  label,
  name,
  defaultValue,
  maxLength,
  help,
}: {
  id: string;
  label: string;
  name: string;
  defaultValue: string;
  maxLength: number;
  help?: React.ReactNode;
}) {
  return (
    <Field label={label} htmlFor={id} help={help}>
      <input
        id={id}
        name={name}
        defaultValue={defaultValue}
        maxLength={maxLength}
        className={inputClass}
      />
    </Field>
  );
}

function Save({ onSaved }: { onSaved: () => void }) {
  const { pending } = useFormStatus();

  return (
    <div className="flex items-center gap-3">
      <button
        type="submit"
        disabled={pending}
        onClick={() => {
          // Close on the way out rather than on the result: the action
          // revalidates, so the saved text is what re-renders underneath.
          if (!pending) setTimeout(onSaved, 0);
        }}
        className={btnPrimary}
      >
        {pending ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
