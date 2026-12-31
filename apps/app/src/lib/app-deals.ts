import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";

export type DealScope = { kind: "personal" } | { kind: "business"; slug: string } | { kind: "shared" };
export type AppDeal = { id: string; deal_number: number; title: string; status: string; counterparty_name: string | null; currency: string; value_minor: number | null; next_action: string | null; updated_at: string; creator_id: string; owner_id: string };
export type AppOffer = { id: string; version: number; status: string; value_minor: number | null; currency: string | null; summary: string | null; proposer_side: string; proposed_by: string | null };
export type AppTerm = { id: string; label: string; status: string };
export type AppDecision = { id: string; title: string; status: string; decision_maker: string | null; requested_by: string };
export type AppParticipant = { id: string; user_id: string | null; display_name: string; role: string };
export type DealActorSide = "owner" | "counterparty" | "observer" | "none";
export type AppEvent = { id: string; event_type: string; created_at: string };
type Failure = { status: "disabled" | "denied" | "unavailable" };
export type AppDealPortfolio = Failure | { status: "ready"; deals: AppDeal[]; total: number };
export type AppDealRoom = Failure | { status: "ready"; deal: AppDeal; offers: AppOffer[]; terms: AppTerm[]; decisions: AppDecision[]; events: AppEvent[]; participants: AppParticipant[]; actorId: string; side: DealActorSide };

const columns = "id,deal_number,title,status,counterparty_name,currency,value_minor,next_action,updated_at,creator_id,owner_id";
export const dealUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function appDealsEnabled(): boolean {
  // Never reuse the older outbound link flag as proof of hardened hosted QDE.
  return process.env.QUINCESTONE_QDE_APP_ENABLED === "true";
}
async function authority(scope: DealScope) {
  if (!appDealsEnabled()) return { status: "disabled" } as const;
  if (scope.kind === "business") {
    const context = await getAuthorizedBusinessBySlug(scope.slug);
    if (!context) return { status: "denied" } as const;
    return { status: "ready", workspaceId: context.workspace.id, userId: context.user.id, role: context.role, client: await createClient() } as const;
  }
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return { status: "denied" } as const;
  return { status: "ready", workspaceId: null, userId: user.id, role: null, client } as const;
}

// Shared access is a separate Personal view of active invitations into business deals.
// It never treats membership alone as participant access, nor does it expose drafts.
export async function listAppDeals(scope: DealScope): Promise<AppDealPortfolio> {
  const auth = await authority(scope);
  if (auth.status !== "ready") return { status: auth.status };
  let scoped = auth.client.from("deals").select(columns, { count: "exact" });
  if (scope.kind === "shared") {
    const { data: invitations, error } = await auth.client.from("deal_participants").select("deal_id")
      .eq("user_id",auth.userId).is("removed_at",null).order("created_at",{ascending:false}).limit(100);
    if (error || !invitations) return { status: "unavailable" };
    const ids = [...new Set(invitations.map(row=>String(row.deal_id)))];
    if (ids.some(id=>!dealUuid.test(id))) return {status:"unavailable"};
    if (!ids.length) return {status:"ready",deals:[],total:0};
    scoped = scoped.in("id",ids).not("workspace_id","is",null).neq("status","draft");
  } else {
    scoped = auth.workspaceId === null ? scoped.is("workspace_id", null) : scoped.eq("workspace_id", auth.workspaceId);
  }
  const { data, error, count } = await scoped.order("updated_at", { ascending: false }).order("id").limit(50);
  if (error || !data || count === null) return { status: "unavailable" };
  return { status: "ready", deals: data, total: count };
}

export async function getAppDealRoom(scope: DealScope, dealId: string): Promise<AppDealRoom> {
  if (!dealUuid.test(dealId)) return { status: "denied" };
  const auth = await authority(scope);
  if (auth.status !== "ready") return { status: auth.status };
  let scoped = auth.client.from("deals").select(columns).eq("id", dealId);
  if(scope.kind==="shared"){
    const {data: invitation,error: invitationError} = await auth.client.from("deal_participants").select("id,role")
      .eq("deal_id",dealId).eq("user_id",auth.userId).is("removed_at",null).maybeSingle();
    if(invitationError)return {status:"unavailable"};
    if(!invitation)return {status:"denied"};
    scoped=scoped.not("workspace_id","is",null).neq("status","draft");
  } else {
    scoped = auth.workspaceId === null ? scoped.is("workspace_id", null) : scoped.eq("workspace_id", auth.workspaceId);
  }
  const { data: deal, error } = await scoped.maybeSingle();
  if (error) return { status: "unavailable" };
  if (!deal) return { status: "denied" };
  const [offers, terms, decisions, events, participants, ownParticipant] = await Promise.all([
    auth.client.from("deal_offers").select("id,version,status,value_minor,currency,summary,proposer_side,proposed_by").eq("deal_id", deal.id).order("version", { ascending: false }).limit(50),
    auth.client.from("deal_terms").select("id,label,status").eq("deal_id", deal.id).order("id").limit(50),
    auth.client.from("deal_decisions").select("id,title,status,decision_maker,requested_by").eq("deal_id", deal.id).order("created_at", { ascending: false }).limit(50),
    auth.client.from("deal_events").select("id,event_type,created_at").eq("deal_id", deal.id).order("created_at", { ascending: false }).limit(50),
    auth.client.from("deal_participants").select("id,user_id,display_name,role").eq("deal_id",deal.id).is("removed_at",null).order("id").limit(100),
    auth.client.from("deal_participants").select("id,role").eq("deal_id",deal.id).eq("user_id",auth.userId).is("removed_at",null).maybeSingle(),
  ]);
  if ([offers, terms, decisions, events, participants].some(result => result.error || !result.data) || ownParticipant.error) return { status: "unavailable" };
  const owning = auth.userId===deal.creator_id || auth.userId===deal.owner_id ||
    (scope.kind==="business" && ["owner","admin"].includes(auth.role??""));
  const role = ownParticipant.data?.role;
  const side: DealActorSide = scope.kind==="shared"
    ? (["participant","counterparty"].includes(role??"")?"counterparty":role==="observer"?"observer":"none")
    : owning?"owner":["participant","counterparty"].includes(role??"")?"counterparty":role==="observer"?"observer":"none";
  // RLS and QDE's transactional commands remain authoritative; side merely limits UI.
  if(scope.kind==="shared" && side==="none")return {status:"denied"};
  return { status: "ready", deal, offers: offers.data!, terms: terms.data!, decisions: decisions.data!, events: events.data!, participants: participants.data!,actorId:auth.userId,side };
}

export function dealValueLabel(minor: number | null, currency: string | null): string {
  if (minor === null) return "Value not set";
  if (!Number.isSafeInteger(minor) || minor < 0 || !currency || !/^[A-Z]{3}$/.test(currency)) return "Value unavailable";
  if (!["USD", "NGN", "GBP", "EUR"].includes(currency)) return `${currency} ${minor.toLocaleString("en-US")} minor units`;
  // These four currencies have two minor-unit decimal places; avoid floating rounding.
  const major = Math.floor(minor / 100).toLocaleString("en-US");
  return `${currency} ${major}.${String(minor % 100).padStart(2, "0")}`;
}
