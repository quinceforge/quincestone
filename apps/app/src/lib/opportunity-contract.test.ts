import { describe, expect, it } from "vitest";
import { transitionOpportunity, validateOpportunityInput, type OpportunityRecord } from "./opportunity-contract";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const customerId = "22222222-2222-4222-8222-222222222222";
const record: OpportunityRecord = {
  id: "33333333-3333-4333-8333-333333333333", workspaceId, customerId,
  title: "Website redesign", currency: "USD", estimatedAmountMinor: 50000, stage: "new", version: 1,
};

describe("opportunity contract", () => {
  it("normalizes customer reference, title and currency", () => {
    expect(validateOpportunityInput({ title: "  New website  ", customerId: customerId.toUpperCase(), currency: "usd", estimatedAmountMinor: 0 }))
      .toEqual({ title: "New website", customerId, currency: "USD", estimatedAmountMinor: 0 });
  });
  it.each([-1, 2.5, Infinity, NaN, 2_147_483_648])("rejects invalid amounts %s", amount => {
    expect(() => validateOpportunityInput({ title: "New website", customerId, currency: "USD", estimatedAmountMinor: amount })).toThrow();
  });
  it("rejects missing customer and invalid currency", () => {
    expect(() => validateOpportunityInput({ title: "New website", customerId: "invalid", currency: "USD", estimatedAmountMinor: null })).toThrow();
    expect(() => validateOpportunityInput({ title: "New website", customerId, currency: "US$", estimatedAmountMinor: null })).toThrow();
  });
  it("allows only ordered, versioned transitions", () => {
    const qualified = transitionOpportunity(record, "qualified", 1, workspaceId);
    expect(transitionOpportunity(qualified, "lost", 2, workspaceId).stage).toBe("lost");
    expect(() => transitionOpportunity(qualified, "proposal", 2, workspaceId)).toThrow();
    expect(() => transitionOpportunity({...qualified,stage:"proposal"}, "won", 2, workspaceId)).toThrow();
    expect(() => transitionOpportunity(record, "won", 1, workspaceId)).toThrow();
    expect(() => transitionOpportunity(record, "qualified", 0, workspaceId)).toThrow();
    expect(() => transitionOpportunity(record, "qualified", 1, customerId)).toThrow();
  });
  it("prevents mutation after terminal outcomes", () => {
    const lost = transitionOpportunity(record, "lost", 1, workspaceId);
    expect(() => transitionOpportunity(lost, "qualified", 2, workspaceId)).toThrow();
  });
});
