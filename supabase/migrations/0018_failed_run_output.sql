-- Lumo-Ops — keep a short sample of the model output that could not be read
--
-- Why this exists, and why it was deliberately NOT added twice before.
--
-- A founder reported "The pack came back unreadable." The failure was logged,
-- but only as a reason and some counts, because `lib/obs/log.ts` rule 2 says a
-- log line never carries generated copy — the run id is the join key and the
-- database holds the content. That rule is right. The gap was that nothing in
-- the database held THIS content either, so the reason could not be checked
-- against what the model actually said, and two plausible causes were fixed on
-- hypothesis rather than on evidence.
--
-- The ordering that shapes the design: `runGeneration` closes the run as
-- `succeeded` the moment the provider answers, and the pack is parsed AFTER
-- that. So a run whose output turns out to be unreadable is already recorded as
-- a success by the time anyone knows otherwise. It is not one — the product got
-- nothing out of it — so the snippet and the correction are written together,
-- by one function, or not at all.
--
-- That coupling is the privacy control, and it is structural rather than a
-- comment asking nicely: there is no way to store model output here without
-- also marking that run failed, so this cannot quietly become "keep every model
-- response" without corrupting the operator's own success metrics and daily
-- counts. Writing it is an admission that the run was wasted.
--
-- The rest of the narrowing:
--
--   * at most 2000 characters, enforced here as well as in the application, so
--     a caller that forgets cannot write a whole pack into the table
--   * reachable only through `record_run_failure`, like every other write to
--     this table: `ai_run_logs` has a member SELECT policy and no insert or
--     update policy at all
--   * emails, phone numbers and bearer tokens are redacted by the application
--     before it gets here (`redactForDiagnosis` in lib/ai/run.ts). Some
--     generation actions summarise lead records, and a diagnostic sample is not
--     a reason to copy a third party's contact details into a second table.
--
-- What remains is a model's answer about the workspace's own product, behind
-- the same RLS as the rest of that workspace's rows: its members, nobody else.
--
-- Reclassifying succeeded -> failed costs no cap slot: `ai_runs_used_today`
-- counts every status except `refused`, so the founder is not charged twice for
-- a run that was already charged once.
--
-- Retention: these rows cascade-delete with their workspace, and there is no
-- sweeper for the snippet alone. If one is wanted, delete where
-- `output_snippet is not null and created_at < now() - interval '30 days'`; the
-- snippet is for diagnosing a failure that is days old at most, not a permanent
-- record.

alter table public.ai_run_logs
  add column output_snippet text
    check (output_snippet is null or length(output_snippet) <= 2000);

comment on column public.ai_run_logs.output_snippet is
  'First <=2000 chars of model output, written ONLY by record_run_failure and so only on a run marked failed. Redacted of emails/phones/tokens by the application. Diagnostic; safe to delete.';

-- ---------------------------------------------------------------------------
-- record_run_failure — the only way to write the column
-- ---------------------------------------------------------------------------
create function public.record_run_failure(
  run_id uuid,
  p_error text,
  p_snippet text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_workspace uuid;
begin
  select workspace_id into target_workspace
    from public.ai_run_logs
   where id = run_id;

  if target_workspace is null then
    raise exception 'run not found' using errcode = '42501';
  end if;

  if not public.is_member(target_workspace) then
    raise exception 'run not found' using errcode = '42501';
  end if;

  update public.ai_run_logs
     set status = 'failed',
         error = coalesce(left(p_error, 500), error),
         output_snippet = left(p_snippet, 2000),
         finished_at = now()
   where id = run_id;
end;
$$;

-- Supabase grants EXECUTE on a new public function to anon and authenticated by
-- default, and revoking from PUBLIC does not remove a direct grant — the bug
-- 0015 was written to fix. So the grants are stated explicitly, and `anon` is
-- named rather than assumed.
revoke all on function public.record_run_failure(uuid, text, text) from public, anon;
grant execute on function public.record_run_failure(uuid, text, text) to authenticated;
grant execute on function public.record_run_failure(uuid, text, text) to service_role;
