/** Status labels for drafts and publish jobs (002 FR-P-008: per-platform status). */

const STYLES: Record<string, string> = {
  draft: "border-line text-muted",
  awaiting_approval: "border-warn-line bg-warn-soft text-warn",
  approved: "border-success-line bg-success-soft text-success",
  rejected: "border-danger-line bg-danger-soft text-danger",
  published: "border-info-line bg-info-soft text-info",
  scheduled: "border-pending-line bg-pending-soft text-pending",
  queued: "border-pending-line bg-pending-soft text-pending",
  publishing: "border-info-line bg-info-soft text-info",
  failed: "border-danger-line bg-danger-soft text-danger",
  blocked: "border-warn-line bg-warn-soft text-warn",
  cancelled: "border-line text-muted",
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
  return (
    <span
      className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${
        STYLES[status] ?? "border-line"
      }`}
    >
      {LABELS[status] ?? status}
    </span>
  );
}
