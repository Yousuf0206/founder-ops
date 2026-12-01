import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { adminClient, createUser, deleteUser, testEnv } from "../helpers/supabase";

/**
 * `record_run_failure` and `ai_run_outputs` (0018).
 *
 * This is the one place the product copies model output into a second table, so
 * the reach of that write is asserted rather than described: who may write, who
 * may read, and that the 2000-character cap is real and not merely intended.
 *
 * Two properties carry the design:
 *
 *   - Writing a sample and marking the run failed are one call. A sample cannot
 *     be stored without admitting the run was wasted, so this cannot become
 *     "keep every model response" without corrupting the operator's own
 *     success metrics.
 *   - Reading is owner-only, while the rest of the run log stays readable by
 *     any member. That is why the sample is its own table: RLS is row-level, so
 *     one table cannot have two audiences.
 */

const env = testEnv();
const suffix = Math.random().toString(36).slice(2, 8);

describe.skipIf(!env)("failed-run output (0018)", () => {
  let admin: SupabaseClient;
  let owner: { id: string; client: SupabaseClient };
  let editor: { id: string; client: SupabaseClient };
  let stranger: { id: string; client: SupabaseClient };
  let workspaceId: string;

  /** A run claimed by the editor: any member may generate, and so may fail. */
  async function newRun(
    as: { client: SupabaseClient } = editor,
  ): Promise<string> {
    const { data, error } = await as.client.rpc("claim_ai_run", {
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
    owner = await createUser(e, admin, `snip-owner-${suffix}@example.test`);
    editor = await createUser(e, admin, `snip-editor-${suffix}@example.test`);
    stranger = await createUser(e, admin, `snip-out-${suffix}@example.test`);

    const { data: workspace, error } = await admin
      .from("workspaces")
      .insert({ name: `Snippet WS ${suffix}`, slug: `snippet-${suffix}` })
      .select("id")
      .single();
    if (error) throw error;
    workspaceId = workspace.id;

    await admin.from("memberships").insert([
      { user_id: owner.id, workspace_id: workspaceId, role: "owner" },
      { user_id: editor.id, workspace_id: workspaceId, role: "editor" },
    ]);
  });

  afterAll(async () => {
    if (!env) return;
    await admin.from("workspaces").delete().eq("id", workspaceId);
    for (const user of [owner, editor, stranger]) {
      if (user) await deleteUser(admin, user.id);
    }
  });

  it("stores the sample and marks the run failed in one call", async () => {
    const runId = await newRun();

    // Closed as succeeded first, which is the ordering this exists for: the
    // provider answered, and only the caller parsing it knows better.
    await editor.client.rpc("finish_ai_run", {
      run_id: runId,
      final_status: "succeeded",
      p_prompt_tokens: 10,
      p_output_tokens: 20,
      p_cost_usd: null,
      p_error: null,
    });

    const { error } = await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "pack unreadable: too_few_posts",
      p_snippet: '{"angles":[{"angle":"Show the work"}],"posts":[{"platform":"linked',
    });
    expect(error).toBeNull();

    const { data: run } = await editor.client
      .from("ai_run_logs")
      .select("status, error, output_tokens")
      .eq("id", runId)
      .single();

    expect(run!.status).toBe("failed");
    expect(run!.error).toBe("pack unreadable: too_few_posts");
    // The counts the successful close recorded are not destroyed.
    expect(run!.output_tokens).toBe(20);

    const { data: sample } = await owner.client
      .from("ai_run_outputs")
      .select("snippet")
      .eq("run_id", runId)
      .single();

    expect(sample!.snippet).toContain('"angles"');
  });

  it("lets an owner read the sample", async () => {
    const runId = await newRun();
    await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "owner can read",
      p_snippet: "the workspace's own product copy",
    });

    const { data } = await owner.client
      .from("ai_run_outputs")
      .select("snippet")
      .eq("run_id", runId);

    expect(data ?? []).toHaveLength(1);
  });

  it("hides the sample from a member who is not an owner", async () => {
    const runId = await newRun();

    // The editor WROTE this one, and still cannot read it back.
    await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "editor wrote this",
      p_snippet: "generated copy an editor may not read",
    });

    const { data } = await editor.client
      .from("ai_run_outputs")
      .select("snippet")
      .eq("run_id", runId);

    expect(data ?? []).toHaveLength(0);

    // The run log itself stays visible to them: only the sample is restricted.
    const { data: run } = await editor.client
      .from("ai_run_logs")
      .select("status")
      .eq("id", runId)
      .single();
    expect(run!.status).toBe("failed");
  });

  it("hides the sample from outside the workspace entirely", async () => {
    const runId = await newRun();
    await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "members only",
      p_snippet: "not for strangers",
    });

    const { data } = await stranger.client
      .from("ai_run_outputs")
      .select("snippet")
      .eq("run_id", runId);

    expect(data ?? []).toHaveLength(0);
  });

  it("refuses a writer who is not a member, and writes nothing", async () => {
    const runId = await newRun();

    const { error } = await stranger.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "should not land",
      p_snippet: "someone else's product",
    });
    expect(error).not.toBeNull();

    const { data: sample } = await admin
      .from("ai_run_outputs")
      .select("run_id")
      .eq("run_id", runId);
    expect(sample ?? []).toHaveLength(0);

    const { data: run } = await admin
      .from("ai_run_logs")
      .select("status")
      .eq("id", runId)
      .single();
    expect(run!.status).not.toBe("failed");
  });

  it("truncates a sample past the limit instead of refusing it", async () => {
    const runId = await newRun();

    const { error } = await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "oversized",
      p_snippet: "y".repeat(5000),
    });
    expect(error).toBeNull();

    const { data: sample } = await owner.client
      .from("ai_run_outputs")
      .select("snippet")
      .eq("run_id", runId)
      .single();

    expect(sample!.snippet).toHaveLength(2000);
  });

  it("keeps one sample per run, replaced rather than accumulated", async () => {
    const runId = await newRun();

    await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "first",
      p_snippet: "first attempt",
    });
    await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "second",
      p_snippet: "second attempt",
    });

    const { data } = await owner.client
      .from("ai_run_outputs")
      .select("snippet")
      .eq("run_id", runId);

    expect(data ?? []).toHaveLength(1);
    expect(data![0]!.snippet).toBe("second attempt");
  });

  it("records the failure with no sample at all when none is given", async () => {
    const runId = await newRun();

    const { error } = await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "provider timed out",
      p_snippet: null,
    });
    expect(error).toBeNull();

    const { data: run } = await editor.client
      .from("ai_run_logs")
      .select("status")
      .eq("id", runId)
      .single();
    expect(run!.status).toBe("failed");

    const { data: sample } = await owner.client
      .from("ai_run_outputs")
      .select("run_id")
      .eq("run_id", runId);
    expect(sample ?? []).toHaveLength(0);
  });

  it("refuses an unknown run id", async () => {
    const { error } = await editor.client.rpc("record_run_failure", {
      p_run_id: "00000000-0000-0000-0000-000000000000",
      p_error: "nowhere",
      p_snippet: "x",
    });
    expect(error).not.toBeNull();
  });

  it("drops the sample when its run log goes", async () => {
    const runId = await newRun();
    await editor.client.rpc("record_run_failure", {
      p_run_id: runId,
      p_error: "cascade",
      p_snippet: "should not outlive its run",
    });

    await admin.from("ai_run_logs").delete().eq("id", runId);

    const { data } = await admin.from("ai_run_outputs").select("run_id").eq("run_id", runId);
    expect(data ?? []).toHaveLength(0);
  });
});
