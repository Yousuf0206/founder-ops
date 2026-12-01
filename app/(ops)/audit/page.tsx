import { requireSession } from "@/lib/knowledge/repo";
import { isOwner } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import { Badge, emptyClass, listClass } from "@/app/ui";

/**
 * Audit viewer (T5.5). Constitution VII made legible: every AI run and every
 * approval, in one list, readable by any member and editable by nobody.
 *
 * One exception to "any member": the diagnostic sample of model output kept for
 * a run whose output could not be parsed (0018). That is generated copy about
 * the workspace's product, and for `learn` and `campaign` runs it can quote a
 * lead, so it is owner-only — enforced by an RLS policy on
 * `public.ai_run_outputs`, not by this query. The role check here only decides
 * whether to ASK: a non-owner's request would return no rows anyway, and not
 * asking saves a round trip and keeps the intent legible.
 */
export default async function AuditPage() {
  const session = await requireSession();
  const workspaceId = session.activeWorkspace.workspaceId;
  const owner = isOwner(session.activeWorkspace.role);
  const supabase = await createSupabaseServerClient();

  const [{ data: audits }, { data: runs }, { data: outputs }] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("id, action, target_type, target_id, meta, created_at, profiles:actor (email)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("ai_run_logs")
      .select("id, action, status, model, prompt_tokens, output_tokens, error, created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(200),
    owner
      ? supabase
          .from("ai_run_outputs")
          .select("run_id, snippet")
          .eq("workspace_id", workspaceId)
          .order("created_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] as { run_id: string; snippet: string }[] }),
  ]);

  const snippetFor = new Map(
    (outputs ?? []).map((row) => [row.run_id as string, row.snippet as string]),
  );

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Audit</h1>
      <p className="mt-1 text-sm text-muted">
        Append-only. Written by the database, not by the app, so an actor cannot edit their
        own trail.
      </p>

      <section className="mt-8">
        <h2 className="text-sm font-medium">Actions</h2>
        {(audits ?? []).length === 0 ? (
          <p className={`${emptyClass} mt-3`}>
            Nothing recorded yet.
          </p>
        ) : (
          <ul className={`${listClass} mt-3 text-sm`}>
            {(audits ?? []).map((entry) => {
              const actor = entry.profiles as unknown as { email: string } | null;
              return (
                <li key={entry.id} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                  <span className="min-w-0">
                    <code className="text-xs">{entry.action}</code>
                    {entry.target_type && (
                      <span className="ml-2 text-xs text-muted">
                        {entry.target_type}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {actor?.email ?? "system"} · {new Date(entry.created_at).toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium">AI runs</h2>
        {(runs ?? []).length === 0 ? (
          <p className={`${emptyClass} mt-3`}>
            No runs yet.
          </p>
        ) : (
          <ul className={`${listClass} mt-3 text-sm`}>
            {(runs ?? []).map((run) => (
              <li key={run.id} className="px-4 py-2.5">
                <div className="flex items-baseline justify-between gap-4">
                  <span>
                    <code className="text-xs">{run.action}</code>
                    <span
                      className={`ml-2 text-xs ${
                        run.status === "failed" || run.status === "refused"
                          ? "text-danger"
                          : "text-muted"
                      }`}
                    >
                      {run.status}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">
                    {run.prompt_tokens !== null &&
                      `${run.prompt_tokens}+${run.output_tokens ?? 0} tok · `}
                    {new Date(run.created_at).toLocaleString()}
                  </span>
                </div>
                {run.error && <p className="mt-1 text-xs text-danger">{run.error}</p>}

                {snippetFor.has(run.id) && (
                  /*
                   * Collapsed, because this is the only place in the product
                   * that shows raw model output and most visits to /audit are
                   * not about it. `whitespace-pre-wrap` and `break-all` so a
                   * 2000-character unbroken JSON string wraps inside the row
                   * instead of widening the page.
                   */
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted marker:text-muted">
                      What the model returned{" "}
                      <Badge tone="warn">owner only</Badge>
                    </summary>
                    <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap break-all rounded-lg border border-line bg-ground p-3 font-mono text-xs">
                      {snippetFor.get(run.id)}
                    </p>
                    <p className="mt-1.5 text-xs text-muted">
                      The first 2000 characters of what the provider sent, with email
                      addresses, phone numbers and anything token-shaped removed. Kept only
                      because this run could not be read, and safe to delete.
                    </p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
