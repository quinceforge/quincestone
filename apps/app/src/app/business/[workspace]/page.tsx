import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { getBusinessContext } from "@/lib/business-context";
import { createClient } from "@/lib/supabase/server";
import { isSafeLinkUrl } from "@/lib/safe-external-link";
import { financeEnabled } from "@/lib/business-finance";
import { executionEnabled } from "@/lib/business-execution";

export default async function BusinessHome({params}:{params:Promise<{workspace:string}>}){
  const {workspace:slug}=await params;
  const authority=await getAuthorizedBusinessBySlug(slug);
  if(!authority)notFound();
  const context=await getBusinessContext(authority.workspace.id);
  const supabase=await createClient();
  const {count:edgeCount,error:edgeError}=await supabase.from("edge_installations").select("id",{count:"exact",head:true}).eq("workspace_id",authority.workspace.id).eq("status","active");
  const {count:demandCount,error:demandError}=await supabase.from("interactions").select("id",{count:"exact",head:true}).eq("workspace_id",authority.workspace.id);
  return <section className="page-section">
    <span className="eyebrow">Business · {authority.role}</span><h1>{authority.workspace.name}</h1>
    <p className="lede">{context ? "Your business context is ready." : "Complete the minimum setup so Quincestone can understand and route incoming customer demand."}</p>
    <p className="muted">Live workspace records only. Counts are never estimated or filled with demonstration data.</p>
    {context?.website && isSafeLinkUrl(context.website) ? <p><a href={context.website} target="_blank" rel="noopener noreferrer">Business website ↗</a></p> : null}
    <div className="record-list">
      {financeEnabled()&&["owner","admin"].includes(authority.role)&&<article className="record"><div><div className="panel-kicker">Financial intelligence</div><h2>Finance</h2><p className="muted">Review expenses, control project budgets and understand commercial planning.</p></div><Link className="panel-link" href={`/business/${encodeURIComponent(slug)}/finance`}>Open finance →</Link></article>}
      {executionEnabled()&&<article className="record"><div><div className="panel-kicker">Business execution</div><h2>Execution centre</h2><p className="muted">Manage active projects, team responsibilities, milestones, documents and internal review.</p></div><Link className="panel-link" href={`/business/${encodeURIComponent(slug)}/projects`}>Open execution centre →</Link></article>}
      <article className="record"><div><div className="panel-kicker">Business profile</div><h2>{context?"Complete":"Setup required"}</h2></div><Link className="panel-link" href={`/business/${slug}/setup`}>{context?"Review":"Set up"} →</Link></article>
      <article className="record"><div><div className="panel-kicker">Edge</div><h2>{edgeError?"Unavailable":edgeCount?"Connected":"Not connected"}</h2></div>{context&&!edgeCount?<Link className="panel-link" href="/integrations">Connect Edge →</Link>:null}</article>
      <article className="record"><div><div className="panel-kicker">Customer directory</div><h2>Customers</h2><p className="muted">View the contact records available to your workspace.</p></div><Link className="panel-link" href={`/business/${encodeURIComponent(slug)}/customers`}>View customers →</Link></article>
      <article className="record"><div><div className="panel-kicker">First customer demand</div><h2>{demandError?"Unavailable":demandCount?`${demandCount} recorded`:"No demand recorded"}</h2><p className="muted">{demandError?"Demand records could not be loaded. Try again later.":demandCount?"Customer interactions have been recorded in this workspace.":"Connect a demand source to begin receiving real customer activity."}</p></div><Link className="panel-link" href={`/business/${encodeURIComponent(slug)}/demand`}>View activity →</Link></article>
      <article className="record"><div><div className="panel-kicker">Commercial pipeline</div><h2>Opportunities</h2><p className="muted">Qualify customer demand and prepare governed Deal drafts.</p></div><Link className="panel-link" href={`/business/${encodeURIComponent(slug)}/opportunities`}>View opportunities →</Link></article>
      <article className="record"><div><div className="panel-kicker">Negotiated commerce</div><h2>Deals</h2><p className="muted">Review proposals, terms and decisions in this business context.</p></div><Link className="panel-link" href={`/business/${encodeURIComponent(slug)}/deals`}>View deals →</Link></article>
    </div>
    {!context?<Link className="button" href={`/business/${slug}/setup`}>Set up business</Link>:!edgeCount?<Link className="button" href="/integrations">Connect Edge</Link>:null}
  </section>;
}