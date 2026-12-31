export type OpportunityStage = "new" | "qualified" | "proposal" | "won" | "lost";
export type OpportunityInput = { title: string; customerId: string; currency: string; estimatedAmountMinor: number | null };
export type OpportunityRecord = OpportunityInput & { id: string; workspaceId: string; stage: OpportunityStage; version: number };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Direct manual transitions cannot create a canonical proposal or assert a verified win.
const allowed: Record<OpportunityStage, readonly OpportunityStage[]> = {
  new: ["qualified", "lost"],
  qualified: ["lost"],
  proposal: [],
  won: [],
  lost: [],
};

export function validateOpportunityInput(input: OpportunityInput): OpportunityInput {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 160) throw new Error("Opportunity title must be 3–160 characters.");
  if (!uuid.test(input.customerId)) throw new Error("A valid customer reference is required.");
  const currency = input.currency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("A valid ISO-style currency code is required.");
  if (input.estimatedAmountMinor !== null && (!Number.isSafeInteger(input.estimatedAmountMinor) || input.estimatedAmountMinor < 0 || input.estimatedAmountMinor > 2_147_483_647)) {
    throw new Error("Estimated amount must be a supported nonnegative minor-unit integer.");
  }
  return { title, customerId: input.customerId.toLowerCase(), currency, estimatedAmountMinor: input.estimatedAmountMinor };
}

export function transitionOpportunity(record: OpportunityRecord, next: OpportunityStage, expectedVersion: number, activeWorkspaceId: string): OpportunityRecord {
  if (!uuid.test(activeWorkspaceId) || record.workspaceId !== activeWorkspaceId) throw new Error("Opportunity does not belong to this workspace.");
  if (!Number.isSafeInteger(expectedVersion) || record.version !== expectedVersion) throw new Error("Opportunity changed; reload before updating.");
  if (!allowed[record.stage].includes(next)) throw new Error("This opportunity transition is not allowed.");
  return { ...record, stage: next, version: record.version + 1 };
}
