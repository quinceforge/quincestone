import Link from "next/link";
import { notFound } from "next/navigation";
import { listProjects,memberLabel } from "@/lib/business-execution";
import { ExecutionForm } from "@/components/account/execution-forms";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{workspace:string}>}){
 const {workspace:slug}=await params;const root=`/business/${encodeURIComponent(slug)}`;
 const result=await listProjects(slug);
 if(result.status==="denied")notFound();
 if(result.status!=="ready")return <section className="page-section"><h1>Projects</h1><div className="panel" role="status"><p>{result.status==="disabled"?"Business execution is awaiting verified activation.":"Workspace project records are unavailable."}</p></div><Link href={root}>Back to business</Link></section>;
 const customer=new Map(result.customers.map(c=>[c.id,c.full_name]));
 const context={slug,requestScope:result.requestScope};
 return <section className="page-section">
  <span className="eyebrow">Business · {result.workspaceName}</span><h1>Execution centre</h1>
  <p className="lede">Plan work, assign responsibility, track milestones and review outcomes.</p>
  <div className="record-list" aria-label="Workspace execution metrics">
   {[[result.total,"Projects"],[result.active,"Active projects"],[result.review,"Awaiting independent review"],[result.assigned,"Your unfinished assignments"]].map(([count,label])=><article className="record" key={String(label)}><div><p className="panel-kicker">{label}</p><h2>{count}</h2></div></article>)}
  </div>
  {result.canWrite&&<section className="panel" style={{marginTop:16}}><h2>Create project</h2>
   <ExecutionForm {...context} command="create_project" label="Create internal project" confirmation="Create an internal operational project, not a customer contract.">
    <label>Project name<input name="title" minLength={3} maxLength={160} required/></label><label>Purpose<textarea name="description" maxLength={4000} rows={3}/></label>
    <label>Customer reference (optional)<select name="customer_id"><option value="">None</option>{result.customers.map(c=><option key={c.id} value={c.id}>{c.full_name}</option>)}</select></label>
    <label>Target date<input type="date" name="due_on"/></label>
   </ExecutionForm>
   {result.deals.filter(d=>!result.projects.some(p=>p.source_deal_id===d.id)).length>0&&<details style={{marginTop:16}}><summary>Prepare a project from an accepted deal</summary><ExecutionForm {...context} command="create_project" formKey="deal" label="Create deal planning project" confirmation="Create planning work only; an accepted offer does not authorize delivery."><label>Accepted deal<select name="deal_id" required><option value="">Select deal</option>{result.deals.filter(d=>!result.projects.some(p=>p.source_deal_id===d.id)).map(d=><option key={d.id} value={d.id}>{d.title}</option>)}</select></label><label>Project name<input name="title" required minLength={3} maxLength={160}/></label><label>Planning scope<textarea name="description" maxLength={4000} rows={3}/></label><label>Target date<input type="date" name="due_on"/></label></ExecutionForm></details>}
  </section>}
  <section className="panel" style={{marginTop:16}}><h2>Projects</h2>{!result.projects.length?<p>No projects recorded yet.</p>:<div className="record-list">{result.projects.map(p=><article className="record" key={p.id}><div style={{minWidth:0,overflowWrap:"anywhere"}}><p className="panel-kicker">{p.mode==="deal_planning"?"Deal planning":"Internal"} · {p.status}</p><h3>{p.title}</h3><p>{p.customer_id?customer.get(p.customer_id)??"Customer reference recorded":"No customer reference"} · {p.due_on??"No target date"}</p></div><Link className="panel-link" href={root+"/projects/"+p.id}>Open project →</Link></article>)}</div>}
   {result.total>result.projects.length&&<p className="muted">Showing the 100 most recently updated projects of {result.total}.</p>}
  </section>
  <section className="panel" style={{marginTop:16}}><h2>Team</h2><p className="muted">Existing workspace roles; this view does not grant or change access. Showing up to 100 members.</p><ul>{result.members.map(m=><li key={m.user_id}>{memberLabel(m,result.actorId)}</li>)}</ul></section>
  <p><Link href={root+"/customers"}>Customers</Link> · <Link href={root+"/opportunities"}>Opportunities</Link> · <Link href={root+"/deals"}>Deals</Link></p>
 </section>;
}
