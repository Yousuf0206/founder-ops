import Link from "next/link";

import { requireSession } from "@/lib/knowledge/repo";
import { createSupabaseServerClient } from "@/lib/db/server";
import { Badge, emptyClass, listClass, type Tone } from "@/app/ui";

/*
 * A third copy of the tone table lived here, mapping lead intent to the same
 * literal colour strings as the status pill and app/ui.tsx. Only the mapping is
 * this screen's business; the colours are not.
 */
const INTENT_TONE: Record<string, Tone> = {
  high: "success",
  medium: "warn",
  low: "neutral",
  unknown: "neutral",
};

export default async function LeadsPage() {
  const session = await requireSession();
  const supabase = await createSupabaseServerClient();

  const { data: leads } = await supabase
    .from("leads")
    .select("*")
    .eq("workspace_id", session.activeWorkspace.workspaceId)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Leads</h1>
      <p className="mt-1 text-sm text-muted">
        Inbound only. Lumo Grow never contacts a lead — high-intent arrivals notify the
        workspace owner instead.
      </p>

      {(leads ?? []).length === 0 ? (
        <p className={`${emptyClass} mt-6`}>
          No leads yet. Point a form at{" "}
          <code className="text-xs">POST /api/ops/leads/ingest</code> with this workspace&rsquo;s
          ingest secret.
        </p>
      ) : (
        <ul className={`${listClass} mt-6`}>
          {(leads ?? []).map((lead) => (
            <li key={lead.id}>
              <Link
                href={`/leads/${lead.id}`}
                className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-ground"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {lead.name || lead.email}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {lead.segment} · {lead.source} · {lead.stage}
                    {lead.seen_count > 1 && ` · seen ${lead.seen_count}×`}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-muted">{lead.score}</span>
                  <Badge tone={INTENT_TONE[lead.intent] ?? "neutral"}>{lead.intent}</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
