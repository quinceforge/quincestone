import Link from "next/link";
import { notFound } from "next/navigation";
import { DealControls } from "./deal-controls";
import { CommercialReviewPanel } from "./commercial-review-panel";
import { SandboxPaymentPanel } from "./sandbox-payment-panel";
import { SharedPlanningPanel } from "./shared-planning-panel";
import { qdeAppCommandsEnabled } from "@/lib/deal-command-contract";
import { dealValueLabel, getAppDealRoom, listAppDeals, type DealScope } from "@/lib/app-deals";

function Unavailable({ disabled }: { disabled: boolean }) {
  return <div className="panel panel-empty" role="status"><h2>{disabled ? "Deals access is not enabled" : "Deals unavailable"}</h2><p>{disabled ? "The negotiated commerce service is awaiting verified activation in this App." : "We could not verify your commercial records. Try again later."}</p></div>;
}
export async function DealsPortfolio({ scope, base }: { scope: DealScope; base: string }) {
  const result = await listAppDeals(scope);
  if (result.status === "denied") notFound();
  return <section className="page-section">
    <span className="eyebrow">{scope.kind === "business" ? "Business" : "Personal"} · Negotiated commerce</span>
    <h1>{scope.kind==="shared"?"Shared deals":"Deals"}</h1><p className="lede">Review commercial proposals and negotiated terms in your current context.</p>
    {scope.kind==="personal"&&<p><Link href="/account/deals/shared">Deals shared with me →</Link></p>}{scope.kind==="shared"&&<p><Link href="/account/deals">← Personal deals</Link></p>}
    {result.status !== "ready" ? <Unavailable disabled={result.status === "disabled"} /> : result.total === 0 ? <div className="panel panel-empty"><h2>No accessible deals yet</h2><p>Commercial records appear when a deal is created or shared with you through the authorized Deals service.</p></div> : <>
      <p className="muted">{result.total} {scope.kind==="shared"?"matching shared deals":"accessible deals"}{result.total > result.deals.length ? ` · Showing ${result.deals.length} most recently updated` : ""}</p>
      <div className="record-list" aria-label="Deal portfolio">{result.deals.map(deal => <article className="record" key={deal.id}>
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}><p className="panel-kicker">QSD-{deal.deal_number} · {deal.status.replaceAll("_", " ")}</p><h2>{deal.title}</h2><p className="muted">{deal.counterparty_name ?? "Counterparty not specified"} · {dealValueLabel(deal.value_minor, deal.currency)}</p><p>{deal.next_action ?? "Next action not set"}</p></div><Link className="panel-link" href={`${base}/${encodeURIComponent(deal.id)}`}>Open deal →</Link>
      </article>)}</div>
      {scope.kind==="shared"&&<p className="muted">Matches are limited to the most recent 100 active invitations.</p>}
    </>}
  </section>;
}
export async function AppDealDetails({ scope, base, dealId }: { scope: DealScope; base: string; dealId: string }) {
  const result = await getAppDealRoom(scope, dealId);
  if (result.status === "denied") notFound();
  if (result.status !== "ready") return <section className="page-section"><h1>Deal</h1><Link href={base}>Back to Deals</Link><Unavailable disabled={result.status === "disabled"} /></section>;
  const { deal, offers, terms, decisions, events,participants } = result;
  return <section className="page-section">
    <p><Link href={base}>← Deals</Link></p><span className="eyebrow">QSD-{deal.deal_number} · {deal.status.replaceAll("_", " ")}</span><h1 style={{ overflowWrap: "anywhere" }}>{deal.title}</h1>
    <p className="lede">{deal.counterparty_name ?? "Counterparty not specified"}</p>
    <div className="panel"><h2>Commercial value</h2><p>{dealValueLabel(deal.value_minor, deal.currency)}</p><h3>Next action</h3><p>{deal.next_action ?? "Not specified"}</p><p className="muted">Recorded deal value is not collected revenue. Agreements, payments and delivery require separate confirmation.</p></div>
    <section className="panel" style={{ marginTop: 16 }}><h2>Offer history</h2>{offers.length === 0 ? <p>No visible offers.</p> : <ul>{offers.map(offer => <li key={offer.id}><strong>Version {offer.version} · {dealValueLabel(offer.value_minor, offer.currency)}</strong><p>{offer.status.replaceAll("_", " ")}</p>{offer.summary && <p style={{ overflowWrap: "anywhere" }}>{offer.summary}</p>}</li>)}</ul>}</section>
    <section className="panel" style={{ marginTop: 16 }}><h2>Terms</h2>{terms.length === 0 ? <p>No visible terms.</p> : <ul>{terms.map(term => <li key={term.id}>{term.label} · {term.status.replaceAll("_", " ")}</li>)}</ul>}</section>
    <section className="panel" style={{ marginTop: 16 }}><h2>Decisions</h2>{decisions.length === 0 ? <p>No visible decisions.</p> : <ul>{decisions.map(decision => <li key={decision.id}>{decision.title} · {decision.status.replaceAll("_", " ")}</li>)}</ul>}</section>
    <section className="panel" style={{ marginTop: 16 }}><h2>Activity</h2>{events.length === 0 ? <p>No visible events.</p> : <ul>{events.map(event => <li key={event.id}>{event.event_type.replaceAll("_", " ")} · <time dateTime={event.created_at}>{new Date(event.created_at).toLocaleDateString("en-US", { timeZone: "UTC" })}</time></li>)}</ul>}</section>
    <section className="panel" style={{marginTop:16}}><h2>Participants</h2>{participants.length===0?<p>No visible participants.</p>:<ul>{participants.map(p=><li key={p.id}>{p.display_name} · {p.role}</li>)}</ul>}</section>
    {qdeAppCommandsEnabled()?<DealControls key={`${deal.id}:${deal.status}:${offers[0]?.id??"none"}`} scope={scope} room={result}/>:<p className="muted">Negotiation commands are awaiting verified activation.</p>}
    <CommercialReviewPanel scope={scope} room={result}/>
    <SandboxPaymentPanel scope={scope} room={result}/>
    <SharedPlanningPanel scope={scope} room={result}/>
    <p className="muted">Up to 50 visible records in each history section and 100 active participants. Negotiation and approvals remain governed by the Deals service.</p>
  </section>;
}
