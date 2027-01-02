import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject,memberLabel } from "@/lib/business-execution";
import { ExecutionForm } from "@/components/account/execution-forms";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{workspace:string;projectId:string}>}){
 const {workspace:slug,projectId}=await params;const root=`/business/${encodeURIComponent(slug)}`;
 const result=await getProject(slug,projectId);if(result.status==="denied")notFound();
 if(result.status!=="ready")return <section className="page-section"><h1>Project</h1><p role="status">Project records are not available.</p><Link href={root+"/projects"}>Back to execution centre</Link></section>;
 const {project:p,tasks,documents,progress,acks,plans,members,actorId,canWrite}=result;
 const ctx={slug,requestScope:result.requestScope,projectId:p.id};const open=["planned","active"].includes(p.status);
 const assignee=(id:string|null)=>id?members.find(m=>m.user_id===id)?memberLabel(members.find(m=>m.user_id===id)!,actorId):"Former or unlisted member":"Unassigned";
 const choices=(selected:string|null=null)=><select name="assignee_id" defaultValue={selected??""}><option value="">Unassigned</option>{members.map(m=><option key={m.user_id} value={m.user_id}>{memberLabel(m,actorId)}</option>)}</select>;
 const done=tasks.filter(t=>t.status==="done").length;
 const latest=documents.filter(d=>!documents.some(other=>other.document_id===d.document_id&&other.version>d.version));
 return <section className="page-section">
  <p><Link href={root+"/projects"}>← Execution centre</Link></p><span className="eyebrow">{p.mode==="deal_planning"?"Deal planning only":"Internal operations"} · {p.status}</span><h1 style={{overflowWrap:"anywhere"}}>{p.title}</h1>
  <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{p.description||"No purpose recorded."}</p><p>Target: {p.due_on??"Not set"}</p>
  {p.source_deal_id&&<p><Link href={root+"/deals/"+p.source_deal_id}>Source deal →</Link> · Planning tasks never represent authorized commercial execution or delivery.</p>}
  <section className="panel"><h2>Project status</h2><p>{done} of {tasks.length} tasks completed · {p.status}</p>
   <progress aria-label="Completed tasks" value={done} max={Math.max(tasks.length,1)}/>{p.review_note&&<p style={{overflowWrap:"anywhere"}}>Review note: {p.review_note}</p>}
   {canWrite&&p.status==="planned"&&<ExecutionForm {...ctx} command="project_state" version={p.version} formKey="start" label="Start internal work" confirmation="Start internal or planning work only."><input type="hidden" name="state" value="active"/></ExecutionForm>}
   {canWrite&&p.status==="active"&&tasks.length>0&&done===tasks.length&&<ExecutionForm {...ctx} command="project_state" version={p.version} formKey="review" label="Submit for independent review" confirmation="All recorded tasks are completed. Request another owning-team reviewer."><input type="hidden" name="state" value="review"/></ExecutionForm>}
   {p.status==="review"&&<p>{p.review_requested_by===actorId?"Another owner or administrator must review your submission.":"Awaiting an owning-team reviewer."}</p>}
   {canWrite&&p.status==="review"&&p.review_requested_by!==actorId&&<ExecutionForm {...ctx} command="project_state" version={p.version} formKey="decision" label="Record internal review" confirmation="This records internal project review only."><label>Decision<select name="state" required><option value="">Choose</option><option value="completed">Approve completion</option><option value="active">Return for work</option></select></label><label>Review note<textarea name="body" required maxLength={1000} rows={3}/></label></ExecutionForm>}
   {canWrite&&open&&<details style={{marginTop:12}}><summary>Cancel internal project</summary><ExecutionForm {...ctx} command="project_state" version={p.version} formKey="cancel" label="Cancel project" confirmation="Cancel this internal project only, not the commercial deal."><input type="hidden" name="state" value="cancelled"/><label>Reason<textarea name="body" required maxLength={1000}/></label></ExecutionForm></details>}
  </section>
  <section className="panel" style={{marginTop:16}}><h2>Tasks and milestones</h2>
   {canWrite&&open&&<ExecutionForm {...ctx} command="create_task" label="Add work item" confirmation="Record an internal assignment."><label>Task title<input name="title" required maxLength={160}/></label><label>Details<textarea name="description" maxLength={4000}/></label><label>Type<select name="kind"><option value="task">Task</option><option value="milestone">Milestone</option></select></label><label>Assignee{choices()}</label><label>Due date<input name="due_on" type="date"/></label></ExecutionForm>}
   {canWrite&&open&&plans.filter(m=>!tasks.some(t=>t.source_plan_id===m.id)).map(m=><ExecutionForm {...ctx} key={m.id} command="import_milestone" formKey={m.id} label="Import planned milestone" confirmation={`Import ${m.label} as planning only.`}><input type="hidden" name="source_plan_id" value={m.id}/><label>Assignee{choices()}</label></ExecutionForm>)}
   {["todo","in_progress","blocked","done"].map(status=><div key={status} style={{marginTop:18}}><h3>{status.replaceAll("_"," ")}</h3>{tasks.filter(t=>t.status===status).length===0?<p className="muted">No items.</p>:tasks.filter(t=>t.status===status).map(t=><article className="record" key={t.id}><div style={{minWidth:0,overflowWrap:"anywhere"}}><h3>{t.title}</h3><p>{t.kind} · {assignee(t.assignee_id)} · {t.due_on??"No deadline"}</p><p style={{whiteSpace:"pre-wrap"}}>{t.description}</p>
     {open&&canWrite&&<details><summary>Assign responsibility</summary><ExecutionForm {...ctx} command="assign_task" recordId={t.id} version={t.version} label="Update assignee" confirmation="Assign this item to a current member."><label>Assignee{choices(t.assignee_id)}</label></ExecutionForm></details>}
     {p.status==="active"&&(canWrite||t.assignee_id===actorId)&&(t.status!=="done"||canWrite)&&<ExecutionForm {...ctx} command="task_state" recordId={t.id} version={t.version} label="Update task" confirmation="Update recorded internal work status."><label>Next status<select name="state" required><option value="">Choose</option>{(t.status==="todo"?["in_progress","blocked"]:t.status==="in_progress"?["blocked","done"]:["in_progress"]).map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label></ExecutionForm>}
    </div></article>)}</div>)}
  </section>
  <section className="panel" style={{marginTop:16}}><h2>Internal documents</h2><p className="muted">Versioned text records; never automatically shared with customers.</p>
   {canWrite&&open&&<ExecutionForm {...ctx} command="create_document" label="Create document" confirmation="Save this internal text record."><label>Title<input name="title" required maxLength={160}/></label><label>Text<textarea name="body" required maxLength={12000} rows={5}/></label></ExecutionForm>}
   {latest.length===0?<p>No documents.</p>:latest.map(d=><article key={d.id} style={{marginTop:16,overflowWrap:"anywhere"}}><h3>{d.title} · v{d.version}</h3><p style={{whiteSpace:"pre-wrap"}}>{d.body}</p>
    {documents.filter(v=>v.document_id===d.document_id&&v.version!==d.version).length>0&&<details><summary>Previous versions</summary>{documents.filter(v=>v.document_id===d.document_id&&v.version!==d.version).map(v=><div key={v.id}><h4>Version {v.version} · {v.title}</h4><p style={{whiteSpace:"pre-wrap"}}>{v.body}</p></div>)}</details>}
    {canWrite&&open&&<details><summary>Record a new version</summary><ExecutionForm {...ctx} command="revise_document" recordId={d.document_id} version={d.version} label="Save new version" confirmation="Preserve the previous version."><label>Title<input name="title" defaultValue={d.title} required maxLength={160}/></label><label>Text<textarea name="body" defaultValue={d.body} required maxLength={12000} rows={5}/></label></ExecutionForm></details>}
   </article>)}
  </section>
  {p.mode==="deal_planning"&&<section className="panel" style={{marginTop:16}}><h2>Counterparty planning updates</h2><p className="muted">Only write text intended for authorized counterparties on this deal, including future admitted counterparties. Acknowledgement is not delivery acceptance.</p>
   {canWrite&&p.status!=="cancelled"&&<ExecutionForm {...ctx} command="share_progress" label="Share planning update" confirmation="Share this exact text with the deal’s authorized counterparties. Do not include private information."><label>Update<textarea name="body" required maxLength={2000} rows={4}/></label></ExecutionForm>}
   {progress.map(u=><article key={u.id} style={{marginTop:12,overflowWrap:"anywhere"}}><p style={{whiteSpace:"pre-wrap"}}>{u.body}</p><p className="muted">{new Date(u.created_at).toLocaleDateString("en-US",{timeZone:"UTC"})} · {acks.filter(a=>a.progress_id===u.id).length} visible acknowledgements</p></article>)}
  </section>}
 </section>;
}
