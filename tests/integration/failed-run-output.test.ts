import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { adminClient, createUser, deleteUser, testEnv } from "../helpers/supabase";

/**
 * `record_run_failure` and `ai_run_logs.output_snippet` (0018).
 *
 * This is the one place the product copies model output into a second table, so
 * the reach of that write is asserted rather than described: who may call it,
 * what it refuses, and that the 2000-character cap is real and not merely
 * intended.
 *
 * The coupling under test is the privacy control. A snippet can only be written
 * by a call that ALSO marks the run failed, so this cannot be turned into "keep
 * every model response" without corrupting the operator's own success metrics.
 */

const env = testEnv();
const suffix = Math.random().toString(36).slice(2, 8);

describe.skipIf(!env)("failed-run output (0018)", () => {
  let admin: SupabaseClient;
  let member: { id: string; client: SupabaseClient };
  let stranger: { id: string; client: SupabaseClient };
  let workspaceId: string;

  async function newRun(): Promise<string> {
    const { data, error } = await member.client.rpc("claim_ai_run", {
      target_workspace: workspaceId,
      run_action: "test.snippet",
      run_model: "test-model",
    });
    if (error) throw error;
    return data as string;
  }

  beforeAll(async () => {
    const e = env!;
    admin = adminClient(e);
    member = await createUser(e, admin, `snippet-${suffix}@example.test`);
    stranger = await createUser(e, admin, `snippet-out-${suffix}@example.test`);

    const { data: workspace, error } = await admin
      .from("workspaces")
      .insert({ name: `Snippet WS ${suffix}`, slug: `snippet-${suffix}` })
      .select("id")
      .single();
    if (error) throw error;
    workspaceId = workspace.id;

    await admin
      .from("memberships")
      .insert({ user_id: member.id, workspace_id: workspaceId, role: "owner" });
  });

  afterAll(async () => {
    if (!env) return;
    await admin.from("workspaces").delete().eq("id", workspaceId);
    if (member) await deleteUser(admin, member.id);
    if (stranger) await deleteUser(admin, stranger.id);
  });

  it("stores the sample and marks the run failed in one call", async () => {
    const runId = await newRun();

    // The run was closed as succeeded, which is the ordering this exists for:
    // the provider answered, and only the caller parsing it knows better.
    await member.client.rpc("finish_ai_run", {
      run_id: runId,
      final_status: "succeeded",
      p_prompt_tokens: 10,
      p_output_tokens: 20,
      p_cost_usd: null,
      p_error: null,
    });

    const { error } = await member.client.rpc("record_run_failure", {
      run_id: runId,
      p_error: "pack unreadable: too_few_posts",
      p_snippet: '{"angles":[{"angle":"Show the work"}],"posts":[{"platform":"linked',
    });
    expect(error).toBeNull();

    const { data: row } = await member.client
      .from("ai_run_logs")
      .select("status, error, output_snippet, output_tokens")
      .eq("id", runId)
      .single();

    expect(row!.status).toBe("failed");
    expect(row!.error).toBe("pack unreadable: too_few_posts");
    expect(row!.output_snippet).toContain('"angles"');
    // The token counts the successful close recorded are not destroyed.
    expect(row!.output_tokens).toBe(20);
  });

  it("truncates a sample past the column's limit instead of refusing it", async () => {
    const runId = await newRun();

    const { error } = await member.client.rpc("record_run_failure", {
      run_id: runId,
      p_error: "oversized",
      p_snippet: "y".repeat(5000),
    });
    expect(error).toBeNull();

    const { data: row } = await member.client
      .from("ai_run_logs")
      .select("output_snippet")
      .eq("id", runId)
      .single();

    expect(row!.output_snippet).toHaveLength(2000);
  });

  it("refuses a caller who is not a member of the run's workspace", async () => {
    const runId = await newRun();

    const { error } = await stranger.client.rpc("record_run_failure", {
      run_id: runId,
      p_error: "should not land",
      p_snippet: "secrets about someone else's product",
    });

    expect(error).not.toBeNull();

    // And nothing was written.
    const { data: row } = await admin
      .from("ai_run_logs")
      .select("status, output_snippet")
      .eq("id", runId)
      .single();
    expect(row!.output_snippet).toBeNull();
    expect(row!.status).not.toBe("failed");
  });

  it("does not let a stranger read the sample, even knowing the run id", async () => {
    const runId = await newRun();
    await member.client.rpc("record_run_failure", {
      run_id: runId,
      p_error: "members only",
      p_snippet: "the workspace's own product copy",
    });

    const { data } = await stranger.client
      .from("ai_run_logs")
      .select("output_snippet")
      .eq("id", runId);

    // RLS on ai_run_logs is a member SELECT policy; a non-member sees no rows.
    expect(data ?? []).toHaveLength(0);
  });

  it("leaves the snippet null when none is given", async () => {
    const runId = await newRun();

    const { error } = await member.client.rpc("record_run_failure", {
      run_id: runId,
      p_error: "provider timed out",
      p_snippet: null,
    });
    expect(error).toBeNull();

    const { data: row } = await member.client
      .from("ai_run_logs")
      .select("status, output_snippet")
      .eq("id", runId)
      .single();

    expect(row!.status).toBe("failed");
    expect(row!.output_snippet).toBeNull();
  });

  it("refuses an unknown run id", async () => {
    const { error } = await member.client.rpc("record_run_failure", {
      run_id: "00000000-0000-0000-0000-000000000000",
      p_error: "nowhere",
      p_snippet: "x",
    });
    expect(error).not.toBeNull();
  });
});
