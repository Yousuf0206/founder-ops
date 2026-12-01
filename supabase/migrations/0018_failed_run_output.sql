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
-- ---------------------------------------------------------------------------
-- Why a separate table rather than a column on ai_run_logs
-- ---------------------------------------------------------------------------
-- The sample is owner-only; the rest of a run log stays readable by any member,
-- because `/audit` is "readable by any member and editable by nobody".
--
-- RLS is row-level, so one table cannot have two audiences. Restricting a
-- single COLUMN means revoking table-level SELECT and re-granting every other
-- column by name — Postgres resolves a privilege check against table-level OR
-- column-level grants, so a column revoke alone does nothing while the table
-- grant stands. That leaves a list of column names in a migration that must be
-- updated every time the table gains one, and a column added later would be
-- silently invisible to the app instead of failing loudly.
--
-- So the sample lives in its own table with its own policy, and the owner check
-- is an ordinary RLS predicate.
--
-- ---------------------------------------------------------------------------
-- The ordering that shapes the write path
-- ---------------------------------------------------------------------------
-- `runGeneration` closes a run as `succeeded` the moment the provider answers,
-- and the pack is parsed AFTER that. So a run whose output turns out to be
-- unreadable is already recorded as a success by the time anyone knows
-- otherwise. It is not one — the product got nothing out of it — so the sample
-- and the correction are written together, by one function, or not at all.
--
-- That coupling is the privacy control, and it is structural rather than a
-- comment asking nicely: there is no way to store model output here without
-- also marking that run failed, so this cannot quietly become "keep every model
-- response" without corrupting the operator's own success metrics and daily
-- counts. Writing a sample is an admission that the run was wasted.
--
-- The rest of the narrowing:
--
--   * at most 2000 characters, enforced here as well as in the application, so
--     a caller that forgets cannot write a whole pack into the table
--   * one row per run, replaced rather than appended, so a retry cannot be used
--     to accumulate samples
--   * no insert or update policy at all: `record_run_failure` is the only way in
--   * emails, phone numbers and bearer tokens are redacted by the application
--     before it gets here (`redactForDiagnosis` in lib/ai/run.ts). `learn` and
--     `campaign` summarise LEAD records, and a diagnostic sample is not a reason
--     to copy a third party's contact details into a second table.
--
-- Reclassifying succeeded -> failed costs no cap slot: `ai_runs_used_today`
-- counts every status except `refused`, so the founder is not charged twice for
-- a run that was already charged once.
--
-- Retention: rows cascade-delete with their run and their workspace, and there
-- is no sweeper for the sample alone. If one is wanted, delete where
-- `created_at < now() - interval '30 days'`; the sample is for diagnosing a
-- failure that is days old at most, not a permanent record.

create table public.ai_run_outputs (
  run_id       uuid primary key references public.ai_run_logs (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  snippet      text not null check (length(snippet) between 1 and 2000),
  created_at   timestamptz not null default now()
);

comment on table public.ai_run_outputs is
  'Owner-only diagnostic sample of model output for a run whose output could not be parsed. Written only by record_run_failure, redacted of emails/phones/tokens by the application, <=2000 chars. Safe to delete.';

create index ai_run_outputs_workspace_idx
  on public.ai_run_outputs (workspace_id, created_at desc);

alter table public.ai_run_outputs enable row level security;

-- Owners only, and read-only. There is deliberately no insert, update or delete
-- policy: the sample is written by a SECURITY DEFINER function and removed only
-- by the cascade or by a service-role sweeper.
create policy ai_run_outputs_select_owner on public.ai_run_outputs
  for select to authenticated
  using (public.is_owner(workspace_id));

-- ---------------------------------------------------------------------------
-- record_run_failure — the only way to write a sample
-- ---------------------------------------------------------------------------
create function public.record_run_failure(
  p_run_id uuid,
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
  -- The parameter is `p_run_id`, not `run_id`, because `ai_run_outputs` has a
  -- `run_id` column and plpgsql keeps its variables in scope inside the
  -- statement. That made the INSERT ambiguous (42702), and — since the function
  -- is atomic — the failure rolled the status update back with it. A local copy
  -- was not enough: `on conflict (run_id)` cannot be table-qualified, so the
  -- only name that is unambiguous everywhere is one no column shares. It also
  -- matches this function's own other parameters.
  target_run uuid := p_run_id;
  trimmed text;
begin
  select workspace_id into target_workspace
    from public.ai_run_logs
   where id = target_run;

  -- One sentence for "no such run" and "not yours": a caller who is not a
  -- member learns nothing about whether the id exists.
  if target_workspace is null or not public.is_member(target_workspace) then
    raise exception 'run not found' using errcode = '42501';
  end if;

  update public.ai_run_logs
     set status = 'failed',
         error = coalesce(left(p_error, 500), error),
         finished_at = now()
   where id = target_run;

  trimmed := left(p_snippet, 2000);

  if trimmed is not null and length(trimmed) > 0 then
    insert into public.ai_run_outputs (run_id, workspace_id, snippet)
    values (target_run, target_workspace, trimmed)
    on conflict (run_id) do update
      set snippet = excluded.snippet,
          created_at = now();
  end if;
end;
$$;

-- Supabase grants EXECUTE on a new public function to anon and authenticated by
-- default, and revoking from PUBLIC does not remove a direct grant — the bug
-- 0015 was written to fix. So the grants are stated explicitly, and `anon` is
-- named rather than assumed.
--
-- `authenticated`, not owner-only: any member whose generation fails must be
-- able to record that it failed. Writing is not reading — the sample they write
-- is one only an owner can read back.
revoke all on function public.record_run_failure(uuid, text, text) from public, anon;
grant execute on function public.record_run_failure(uuid, text, text) to authenticated;
grant execute on function public.record_run_failure(uuid, text, text) to service_role;
