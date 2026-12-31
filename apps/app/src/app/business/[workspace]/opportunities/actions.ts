"use server";
import { revalidatePath } from "next/cache";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { appDealsEnabled } from "@/lib/app-deals";
import { canWriteOpportunity, opportunitiesEnabled, opportunityId, parseOpportunityForm } from "@/lib/business-opportunities";

export type OpportunityActionResult = { status: "idle" | "error" | "success"; message?: string };
function fail(message: string): OpportunityActionResult { return {status:"error",message}; }
function refresh(slug: string) {
  const root = `/business/${encodeURIComponent(slug)}`;
  revalidatePath(`${root}/opportunities`);
  revalidatePath(`${root}/deals`);
}
export async function createOpportunityAction(slug: string, form: FormData): Promise<OpportunityActionResult> {
  if (!opportunitiesEnabled()) return fail("Opportunity management is not enabled.");
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority || !canWriteOpportunity(authority.role)) return fail("Workspace owner or admin authority is required.");
  let input: ReturnType<typeof parseOpportunityForm>;
  try { input = parseOpportunityForm(form); } catch (error) { return fail(error instanceof Error ? error.message : "Invalid opportunity."); }
  try {
    const client = await createClient();
    const { data, error } = await client.rpc("qs_create_opportunity",{p_workspace_id:authority.workspace.id,p_customer_id:input.customerId,p_title:input.title,p_currency:input.currency,p_amount:input.estimatedAmountMinor,p_request_id:input.requestId});
    if (error || typeof data !== "string" || !opportunityId.test(data)) return fail("Could not confirm creation. Retry the same reference and details or reconcile recent opportunities.");
    refresh(slug);
    return {status:"success",message:"Opportunity recorded."};
  } catch { return fail("Creation could not be confirmed. Retry the same reference."); }
}
export async function changeOpportunityAction(slug: string, id: string, version: number, form: FormData): Promise<OpportunityActionResult> {
  if (!opportunitiesEnabled()) return fail("Opportunity management is not enabled.");
  if (!opportunityId.test(id) || !Number.isInteger(version) || version < 1 || version >= 2_147_483_647) return fail("Refresh the opportunity.");
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority || !canWriteOpportunity(authority.role)) return fail("Workspace owner or admin authority is required.");
  const command = form.get("command");
  if (command !== "qualified" && command !== "lost" && command !== "proposal") return fail("Unknown opportunity command.");
  if (command === "proposal" && !appDealsEnabled()) return fail("The verified Deals service is not enabled.");
  try {
    const client = await createClient();
    const args = {p_workspace_id:authority.workspace.id,p_opportunity_id:id,p_expected_version:version};
    const { data, error } = command === "proposal"
      ? await client.rpc("qs_prepare_opportunity_proposal",args)
      : await client.rpc("qs_transition_opportunity",{...args,p_stage:command});
    if (error || typeof data !== "string" || !opportunityId.test(data)) return fail("Could not confirm the change. Refresh and reconcile the current record before another command.");
    refresh(slug);
    return {status:"success",message:command === "proposal" ? "Deal draft prepared. Not shared, accepted or paid." : "Opportunity updated."};
  } catch { return fail("The change could not be confirmed. Refresh the record and retry."); }
}
