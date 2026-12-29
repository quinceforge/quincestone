import { describe, expect, it } from "vitest";
import { projectOpportunity } from "./oss-crm-projection";

const base = { id: "lead_1", workspaceId: "tenant_a", customerName: "Example Customer",
  stage: "qualified" as const, amountMinor: 12500, currency: "USD" };
const scope = { workspaceId: "tenant_a", authorizedWorkspaceIds: ["tenant_a"] };

describe("isolated CRM projection", () => {
  it("preserves canonical workspace and integer money", () => {
    expect(projectOpportunity(base, scope)).toMatchObject({
      externalId: "lead_1", workspaceId: "tenant_a", valueMinor: 12500, currency: "USD"
    });
  });
  it("rejects cross-tenant records", () => {
    expect(() => projectOpportunity({...base, workspaceId: "tenant_b"}, scope)).toThrow(/Unauthorized/);
  });
  it("rejects forged workspace selection", () => {
    expect(() => projectOpportunity(base, {...scope, workspaceId: "tenant_b"})).toThrow(/Unauthorized/);
  });
  it.each([-1, 0.25, Number.MAX_SAFE_INTEGER + 1])("rejects unsafe amount %s", amountMinor => {
    expect(() => projectOpportunity({...base, amountMinor}, scope)).toThrow(/Invalid amount/);
  });
  it("rejects inconsistent amount and currency", () => {
    expect(() => projectOpportunity({...base, amountMinor: null}, scope)).toThrow(/Invalid currency/);
  });
  it("rejects invalid pipeline stages", () => {
    expect(() => projectOpportunity({...base, stage: "admin" as never}, scope)).toThrow(/Invalid stage/);
  });
});
