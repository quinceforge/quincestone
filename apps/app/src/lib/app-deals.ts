import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";

export type DealScope = { kind: "personal" } | { kind: "business"; slug: string };
export type AppDeal = { id: string; deal_number: number; title: string; status: string; counterparty_name: string | null; currency: string; value_minor: number | null; next_action: string | null; updated_at: string };
export type AppOffer = { id: string; version: number; status: string; value_minor: number | null; currency: string | null; summary: string | null };
export type AppTerm = { id: string; label: string; status: string };
export type AppDecision = { id: string; title: string; status: string };
export type AppEvent = { id: string; event_type: string; created_at: string };
type Failure = { status: "disabled" | "denied" | "unavailable" };
export type AppDealPortfolio = Failure | { status: "ready"; deals: AppDeal[]; total: number };
export type AppDealRoom = Failure | { status: "ready"; deal: AppDeal; offers: AppOffer[]; terms: AppTerm[]; decisions: AppDecision[]; events: AppEvent[] };

const columns = "id,deal_number,title,status,counterparty_name,currency,value_minor,next_action,updated_at";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function appDealsEnabled(): boolean {
  // Never reuse the older outbound link flag as proof of hardened hosted QDE.
  return process.env.QUINCESTONE_QDE_APP_ENABLED === "true";
}
async function authority(scope: DealScope) {
  if (!appDealsEnabled()) return { status: "disabled" } as const;
  if (scope.kind === "business") {
    const context = await getAuthorizedBusinessBySlug(scope.slug);
    if (!context) return { status: "denied" } as const;
    return { status: "ready", workspaceId: context.workspace.id, client: await createClient() } as const;
  }
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return { status: "denied" } as const;
  return { status: "ready", workspaceId: null, client } as const;
}

export async function listAppDeals(scope: DealScope): Promise<AppDealPortfolio> {
  const auth = await authority(scope);
  if (auth.status !== "ready") return { status: auth.status };
  const query = auth.client.from("deals").select(columns, { count: "exact" });
  const scoped = auth.workspaceId === null ? query.is("workspace_id", null) : query.eq("workspace_id", auth.workspaceId);
  const { data, error, count } = await scoped.order("updated_at", { ascending: false }).order("id").limit(50);
  if (error || !data || count === null) return { status: "unavailable" };
  return { status: "ready", deals: data, total: count };
}

export async function getAppDealRoom(scope: DealScope, dealId: string): Promise<AppDealRoom> {
  if (!uuid.test(dealId)) return { status: "denied" };
  const auth = await authority(scope);
  if (auth.status !== "ready") return { status: auth.status };
  const query = auth.client.from("deals").select(columns).eq("id", dealId);
  const scoped = auth.workspaceId === null ? query.is("workspace_id", null) : query.eq("workspace_id", auth.workspaceId);
  const { data: deal, error } = await scoped.maybeSingle();
  if (error) return { status: "unavailable" };
  if (!deal) return { status: "denied" };
  const [offers, terms, decisions, events] = await Promise.all([
    auth.client.from("deal_offers").select("id,version,status,value_minor,currency,summary").eq("deal_id", deal.id).order("version", { ascending: false }).limit(50),
    auth.client.from("deal_terms").select("id,label,status").eq("deal_id", deal.id).order("id").limit(50),
    auth.client.from("deal_decisions").select("id,title,status").eq("deal_id", deal.id).order("created_at", { ascending: false }).limit(50),
    auth.client.from("deal_events").select("id,event_type,created_at").eq("deal_id", deal.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if ([offers, terms, decisions, events].some(result => result.error || !result.data)) return { status: "unavailable" };
  return { status: "ready", deal, offers: offers.data!, terms: terms.data!, decisions: decisions.data!, events: events.data! };
}

export function dealValueLabel(minor: number | null, currency: string | null): string {
  if (minor === null) return "Value not set";
  if (!Number.isSafeInteger(minor) || minor < 0 || !currency || !/^[A-Z]{3}$/.test(currency)) return "Value unavailable";
  if (!["USD", "NGN", "GBP", "EUR"].includes(currency)) return `${currency} ${minor.toLocaleString("en-US")} minor units`;
  // These four currencies have two minor-unit decimal places; avoid floating rounding.
  const major = Math.floor(minor / 100).toLocaleString("en-US");
  return `${currency} ${major}.${String(minor % 100).padStart(2, "0")}`;
}
