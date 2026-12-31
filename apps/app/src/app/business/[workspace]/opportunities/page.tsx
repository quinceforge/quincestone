import Link from "next/link";
import { notFound } from "next/navigation";
import { OpportunityCommands, OpportunityCreateForm } from "@/components/account/opportunity-forms";
import { appDealsEnabled, dealValueLabel } from "@/lib/app-deals";
import { listBusinessOpportunities } from "@/lib/business-opportunities";
export const dynamic = "force-dynamic";
const stages = ["new","qualified","proposal","won","lost"] as const;
const labels = {new:"New",qualified:"Qualified",proposal:"Deal draft prepared",won:"Won",lost:"Lost"};
export default async function Page({params}:{params:Promise<{workspace:string}>}){
  const {workspace:slug}=await params;
  const root=`/business/${encodeURIComponent(slug)}`;
  const result=await listBusinessOpportunities(slug);
  if(result.status==="denied")notFound();
  if(result.status!=="ready")return <section className="page-section"><h1>Opportunities</h1><div className="panel panel-empty" role="status"><h2>{result.status==="disabled"?"Opportunity management is not enabled":"Opportunities unavailable"}</h2><p>{result.status==="disabled"?"The persistent workflow is awaiting verified activation.":"We could not verify your business records. Try again later."}</p></div><Link href={root}>Back to business</Link></section>;
  const customers=new Map(result.customers.map(c=>[c.id,c.full_name]));
  return <section className="page-section">
    <span className="eyebrow">Business · {result.workspaceName}</span><h1>Opportunities</h1><p className="lede">Qualify customer demand and prepare commercial proposals. Deal drafts are not agreements or collected revenue.</p>
    <p><Link href={`${root}/customers`}>Customers</Link> · <Link href={`${root}/deals`}>Deals</Link></p>
    {result.canWrite ? <OpportunityCreateForm slug={slug} requestScope={result.requestScope} customers={result.customers}/> : <p className="muted">View only. Workspace owners and admins manage opportunities.</p>}
    {result.canWrite && !result.customers.length && <p><Link href={`${root}/demand`}>Record a customer enquiry first →</Link></p>}
    <p className="muted">{result.total} recorded opportunities{result.total>result.opportunities.length?` · Showing ${result.opportunities.length} recently updated`:""}. Customer selection includes up to 100 records.</p>
    {!appDealsEnabled()&&<p className="muted">Preparing Deal drafts requires verified Deals activation.</p>}
    {stages.map(stage=><section key={stage} className="panel" style={{marginTop:16}}><h2>{labels[stage]}</h2>{result.opportunities.filter(o=>o.stage===stage).length===0?<p className="muted">No records in this stage.</p>:<div className="record-list">{result.opportunities.filter(o=>o.stage===stage).map(o=><article key={o.id} className="record"><div style={{minWidth:0,overflowWrap:"anywhere"}}><h3>{o.title}</h3><p>{customers.get(o.customer_id)??"Customer reference recorded"} · {dealValueLabel(o.estimated_amount_minor,o.currency)}</p>{o.deal_id&&<Link href={`${root}/deals/${encodeURIComponent(o.deal_id)}`}>Open Deal draft →</Link>}{result.canWrite&&<OpportunityCommands key={`${o.id}:${o.version}`} slug={slug} record={o} canPrepare={appDealsEnabled()}/>}</div></article>)}</div>}</section>)}
  </section>;
}
