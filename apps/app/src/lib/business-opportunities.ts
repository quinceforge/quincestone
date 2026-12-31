import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { validateOpportunityInput, type OpportunityStage } from "@/lib/opportunity-contract";

export const OPPORTUNITY_CURRENCIES = ["USD","NGN","GBP","EUR"] as const;
export const opportunityId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type OpportunityRow = { id: string; customer_id: string; title: string; currency: string; estimated_amount_minor: number | null; stage: OpportunityStage; version: number; deal_id: string | null };
export type OpportunityCustomer = { id: string; full_name: string };
export type OpportunityWorkspace = { status: "disabled" | "denied" | "unavailable" } | { status: "ready"; workspaceName: string; requestScope: string; canWrite: boolean; opportunities: OpportunityRow[]; customers: OpportunityCustomer[]; total: number };
export function opportunitiesEnabled() { return process.env.QUINCESTONE_OPPORTUNITIES_ENABLED === "true"; }
export function canWriteOpportunity(role: string) { return role === "owner" || role === "admin"; }
export function parseOpportunityAmount(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(trimmed)) throw new Error("Enter a nonnegative amount with up to two decimal places.");
  const [major, fraction = ""] = trimmed.split(".");
  const amount = Number(major) * 100 + Number(fraction.padEnd(2,"0"));
  if (amount > 2_147_483_647) throw new Error("Amount exceeds the supported limit.");
  return amount;
}
export function parseOpportunityForm(form: FormData) {
  const get = (key: string) => { const value = form.get(key); return typeof value === "string" ? value : ""; };
  const requestId = get("request_id");
  if (!opportunityId.test(requestId)) throw new Error("A valid request reference is required.");
  const input = validateOpportunityInput({ title: get("title"), customerId: get("customer_id"), currency: get("currency"), estimatedAmountMinor: parseOpportunityAmount(get("amount")) });
  if (!(OPPORTUNITY_CURRENCIES as readonly string[]).includes(input.currency)) throw new Error("Choose a supported currency.");
  return { ...input, requestId };
}
export async function listBusinessOpportunities(slug: string): Promise<OpportunityWorkspace> {
  if (!opportunitiesEnabled()) return { status: "disabled" };
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority) return { status: "denied" };
  const client = await createClient();
  const [records, customers] = await Promise.all([
    client.from("business_opportunities").select("id,customer_id,title,currency,estimated_amount_minor,stage,version,deal_id",{count:"exact"}).eq("workspace_id",authority.workspace.id).order("updated_at",{ascending:false}).order("id").limit(100),
    client.from("customers").select("id,full_name").eq("workspace_id",authority.workspace.id).order("full_name").order("id").limit(100),
  ]);
  if (records.error || customers.error || records.count === null || !records.data || !customers.data) return { status: "unavailable" };
  return {status:"ready",workspaceName:authority.workspace.name,requestScope:`${authority.user.id}:${authority.workspace.id}`,canWrite:canWriteOpportunity(authority.role),opportunities:records.data,customers:customers.data,total:records.count};
}
