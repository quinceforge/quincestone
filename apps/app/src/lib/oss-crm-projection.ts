/**
 * QS-OSS-APP-WEB-002: isolated CRM interoperability proof.
 * Inspired by comparing Twenty's CRM object/pipeline model; no upstream code
 * copied, no network calls, and no second source of tenant authority.
 */
export type WorkspaceScope = { workspaceId: string; authorizedWorkspaceIds: readonly string[] };
export type OpportunityInput = {
  id: string; workspaceId: string; customerName: string;
  stage: "new" | "qualified" | "review" | "won" | "lost";
  amountMinor: number | null; currency: string | null;
};
export type CrmProjection = {
  externalId: string; workspaceId: string; displayName: string;
  stage: OpportunityInput["stage"]; valueMinor: number | null; currency: string | null;
};
export function projectOpportunity(input: OpportunityInput, scope: WorkspaceScope): CrmProjection {
  if (!scope.workspaceId || !scope.authorizedWorkspaceIds.includes(scope.workspaceId) ||
      input.workspaceId !== scope.workspaceId) throw new Error("Unauthorized workspace");
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(input.id)) throw new Error("Invalid record identifier");
  if (!input.customerName.trim() || input.customerName.length > 200) throw new Error("Invalid customer name");
  if (!["new", "qualified", "review", "won", "lost"].includes(input.stage)) throw new Error("Invalid stage");
  if (input.amountMinor !== null && (!Number.isSafeInteger(input.amountMinor) || input.amountMinor < 0)) throw new Error("Invalid amount");
  if ((input.amountMinor === null) !== (input.currency === null) ||
      (input.currency !== null && !/^[A-Z]{3}$/.test(input.currency))) throw new Error("Invalid currency");
  return { externalId: input.id, workspaceId: input.workspaceId,
    displayName: input.customerName.trim(), stage: input.stage,
    valueMinor: input.amountMinor, currency: input.currency };
}
