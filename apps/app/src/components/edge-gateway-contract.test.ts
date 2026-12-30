import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const workspaceSource = readFileSync(resolve(process.cwd(), "../../supabase/functions/edge-workspace/index.ts"), "utf8");
const source = readFileSync(resolve(process.cwd(), "../../supabase/functions/edge-channel-gateway/index.ts"), "utf8");
const intelligenceSource = readFileSync(resolve(process.cwd(), "../../supabase/functions/edge-intelligence/index.ts"), "utf8");
const pipelineSource = readFileSync(resolve(process.cwd(), "../../supabase/functions/_shared/edge-pipeline.ts"), "utf8");

describe("public Edge gateway contract", () => {
  it("resolves the workspace only from the installation", () => {
    expect(source).toContain('installation.workspace_id');
    expect(source).not.toContain('input.workspace_id');
  });

  it("fails closed for origin, status and quota", () => {
    expect(source).toContain('installation.status !== "active"');
    expect(source).toContain('origin_not_allowed');
    expect(source).toContain('consume_edge_installation_quota');
    expect(source).toContain("target_installation_limit: INSTALLATION_LIMIT");
    expect(source).not.toContain("consume_edge_intake_quota");
  });

  it("uses the same bounded reader and governed pipeline for both intake paths", () => {
    for (const handler of [source, workspaceSource]) {
      expect(handler).toContain("await readEdgeJson(req)");
      expect(handler).toContain("await runEdgePipeline(");
      expect(handler).not.toContain("await req.json()");
    }
    expect(workspaceSource).toContain("status === 204 ? null");
  });

  it("returns retry guidance for live claims on both intake paths", () => {
    for (const handler of [source, workspaceSource]) {
      expect(handler).toContain('error.code === "interaction_in_progress" ? { "retry-after": "5" } : {}');
    }
    expect(workspaceSource).toContain('"access-control-expose-headers": "retry-after"');
  });

  it("returns a narrow customer-safe receipt", () => {
    expect(source).toContain("publicEdgeReceipt(reference, result.duplicate)");
    expect(source).not.toContain('knowledge:');
    expect(source).not.toContain('policy: result');
    expect(source).not.toContain("interaction?.outcome");
  });
});

describe("Edge trusted gateway boundary", () => {
  const forgeable = /headers\.get\(\s*["'](?:x-forwarded-[a-z-]+|forwarded|x-real-ip|true-client-ip|referer)["']/i;
  it("derives client address only through the trusted platform header helper", () => {
    for (const handler of [source, intelligenceSource]) {
      expect(handler).toContain("trustedClientAddress(req.headers)");
      expect(handler).not.toMatch(forgeable);
    }
  });

  it("binds both authenticated receipt paths to the verified actor", () => {
    expect(workspaceSource).toContain("actorId: userData.user.id");
    expect(workspaceSource).not.toContain("actorId: input.");
    expect(pipelineSource).toContain('source === "app" && (!input.actorId');
    expect(pipelineSource).toContain('"edge_intake_receive_app"');
    expect(pipelineSource).toContain('"edge_intake_receive_customer"');
    expect(pipelineSource.match(/target_actor_id: input\.actorId/g)).toHaveLength(2);
    expect(source).not.toContain("actorId:");
  });

  it("writes intake only through the transactional intake functions", () => {
    for (const fn of ["edge_intake_receive", "edge_intake_claim", "edge_intake_complete", "edge_intake_fail"]) {
      expect(pipelineSource).toContain(`"${fn}"`);
    }
    expect(pipelineSource).not.toMatch(/\.(insert|update|upsert|delete)\(/);
  });
});

describe("service-role confinement", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
  it("Business OS source never holds a service-role or secret Supabase key", () => {
    const offenders = files(resolve(process.cwd(), "src"))
      .filter((path) => /service_role|SERVICE_ROLE|SUPABASE_SECRET|sb_secret_/.test(readFileSync(path, "utf8")));
    expect(offenders).toEqual([]);
  });
});
