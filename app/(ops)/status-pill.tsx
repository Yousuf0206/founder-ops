import { Badge, type Tone } from "@/app/ui";

/**
 * Status labels for drafts and publish jobs (002 FR-P-008: per-platform status).
 *
 * This file used to carry its own copy of the tone table — eleven statuses
 * mapped to literal `border-warn-line bg-warn-soft text-warn` strings, which is
 * the same table `app/ui.tsx` defines for every other badge in the app. Two
 * copies of a colour mapping drift: this one had no `pending` border on
 * `queued` the week the token was added.
 *
 * What is left here is the part that genuinely belongs to this domain — which
 * database status reads as which kind of news, and what to call it in English.
 * The rendering is the shared `Badge`.
 */

const TONES: Record<string, Tone> = {
  draft: "neutral",
  awaiting_approval: "warn",
  approved: "success",
  rejected: "danger",
  published: "info",
  scheduled: "pending",
  queued: "pending",
  publishing: "info",
  failed: "danger",
  blocked: "warn",
  cancelled: "neutral",
};

const LABELS: Record<string, string> = {
  draft: "draft",
  awaiting_approval: "awaiting approval",
  approved: "approved",
  rejected: "rejected",
  published: "published",
  scheduled: "scheduled",
  queued: "queued",
  publishing: "publishing",
  failed: "failed",
  blocked: "blocked",
  cancelled: "cancelled",
};

export function StatusPill({ status }: { status: string }) {
  return <Badge tone={TONES[status] ?? "neutral"}>{LABELS[status] ?? status}</Badge>;
}
