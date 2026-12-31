import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
import { appDealsEnabled,dealUuid } from "@/lib/app-deals";
export const executionEnabled=()=>process.env.QUINCESTONE_BUSINESS_EXECUTION_ENABLED==="true";
export type Project={id:string;title:string;description:string;customer_id:string|null;source_deal_id:string|null;mode:"internal"|"deal_planning";status:string;version:number;due_on:string|null;review_requested_by:string|null;reviewed_by:string|null;review_note:string|null};
export type Task={id:string;title:string;description:string;kind:string;status:string;version:number;assignee_id:string|null;due_on:string|null;source_plan_id:string|null};
export type DocumentVersion={id:string;document_id:string;version:number;title:string;body:string;created_at:string};
export type Member={user_id:string;role:string};
export type Progress={id:string;body:string;created_at:string};
export type Ack={id:string;progress_id:string;actor_id:string;acknowledged_at:string};
export const projectFields="id,title,description,customer_id,source_deal_id,mode,status,version,due_on,review_requested_by,reviewed_by,review_note";
export const taskFields="id,title,description,kind,status,version,assignee_id,due_on,source_plan_id";
type Failure={status:"denied"|"disabled"|"unavailable"};
type Base={status:"ready";workspaceName:string;actorId:string;requestScope:string;canWrite:boolean;members:Member[]};
export type ProjectList=Failure|Base&{projects:Project[];total:number;active:number;review:number;assigned:number;customers:{id:string;full_name:string}[];deals:{id:string;title:string}[]};
export type ProjectDetail=Failure|Base&{project:Project;tasks:Task[];documents:DocumentVersion[];progress:Progress[];acks:Ack[];plans:{id:string;label:string;due_on:string|null}[]};
async function context(slug:string){
 if(!executionEnabled())return {status:"disabled"} as const;
 const auth=await getAuthorizedBusinessBySlug(slug);if(!auth)return {status:"denied"} as const;
 const client=await createClient();
 const members=await client.from("workspace_members").select("user_id,role").eq("workspace_id",auth.workspace.id).order("user_id").limit(100);
 if(members.error||!members.data)return {status:"unavailable"} as const;
 return {status:"ready",client,workspaceId:auth.workspace.id,workspaceName:auth.workspace.name,actorId:auth.user.id,requestScope:`${auth.user.id}:${auth.workspace.id}`,canWrite:["owner","admin"].includes(auth.role),members:members.data} as const;
}
export async function listProjects(slug:string):Promise<ProjectList>{
 const c=await context(slug);if(c.status!=="ready")return {status:c.status};
 const w=c.workspaceId;const q=c.client;
 const [projects,active,review,assigned,customers,deals]=await Promise.all([
  q.from("business_projects").select(projectFields,{count:"exact"}).eq("workspace_id",w).order("updated_at",{ascending:false}).limit(100),
  q.from("business_projects").select("id",{count:"exact",head:true}).eq("workspace_id",w).eq("status","active"),
  q.from("business_projects").select("id",{count:"exact",head:true}).eq("workspace_id",w).eq("status","review"),
  q.from("business_project_tasks").select("id",{count:"exact",head:true}).eq("workspace_id",w).eq("assignee_id",c.actorId).neq("status","done"),
  q.from("customers").select("id,full_name").eq("workspace_id",w).order("full_name").limit(100),
  appDealsEnabled()&&c.canWrite?q.from("deals").select("id,title").eq("workspace_id",w).in("status",["ready_for_agreement","agreed","execution_ready","in_progress"]).order("updated_at",{ascending:false}).limit(100):Promise.resolve({data:[],error:null})
 ]);
 if(projects.error||active.error||review.error||assigned.error||customers.error||deals.error||!projects.data||!customers.data||!deals.data||projects.count===null||active.count===null||review.count===null||assigned.count===null)return {status:"unavailable"};
 return {status:"ready",workspaceName:c.workspaceName,actorId:c.actorId,requestScope:c.requestScope,canWrite:c.canWrite,members:c.members,projects:projects.data as Project[],total:projects.count,active:active.count,review:review.count,assigned:assigned.count,customers:customers.data,deals:deals.data};
}
export async function getProject(slug:string,id:string):Promise<ProjectDetail>{
 if(!dealUuid.test(id))return {status:"denied"};
 const c=await context(slug);if(c.status!=="ready")return {status:c.status};
 const q=c.client,w=c.workspaceId;
 const p=await q.from("business_projects").select(projectFields).eq("workspace_id",w).eq("id",id).maybeSingle();
 if(p.error)return {status:"unavailable"};if(!p.data)return {status:"denied"};
 const project=p.data as Project;
 const [tasks,documents,progress,plans]=await Promise.all([
  q.from("business_project_tasks").select(taskFields).eq("workspace_id",w).eq("project_id",id).order("created_at").limit(100),
  q.from("business_project_documents").select("id,document_id,version,title,body,created_at").eq("workspace_id",w).eq("project_id",id).order("created_at",{ascending:false}).limit(100),
  q.from("business_deal_progress").select("id,body,created_at").eq("workspace_id",w).eq("project_id",id).order("created_at",{ascending:false}).limit(100),
  project.source_deal_id&&c.canWrite&&appDealsEnabled()?q.from("deal_delivery_plans").select("id,label,due_on").eq("deal_id",project.source_deal_id).order("created_at").limit(100):Promise.resolve({data:[],error:null})
 ]);
 if(tasks.error||documents.error||progress.error||plans.error||!tasks.data||!documents.data||!progress.data||!plans.data)return {status:"unavailable"};
 const acks=progress.data.length?await q.from("business_deal_progress_ack").select("id,progress_id,actor_id,acknowledged_at").in("progress_id",progress.data.map(p=>p.id)).limit(1000):{data:[],error:null};
 if(acks.error||!acks.data)return {status:"unavailable"};
 return {status:"ready",workspaceName:c.workspaceName,actorId:c.actorId,requestScope:c.requestScope,canWrite:c.canWrite,members:c.members,project,tasks:tasks.data as Task[],documents:documents.data,progress:progress.data,acks:acks.data,plans:plans.data};
}
export function memberLabel(m:Member,actor:string){return m.user_id===actor?`You · ${m.role}`:`Member ${m.user_id.slice(0,8)} · ${m.role}`;}
