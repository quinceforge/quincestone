import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { executionEnabled } from "@/lib/business-execution";
import type { AppDealRoom,DealScope } from "@/lib/app-deals";
import { ProgressAckForm } from "./execution-forms";

export async function SharedPlanningPanel({scope,room}:{scope:DealScope;room:Extract<AppDealRoom,{status:"ready"}>}){
 if(!executionEnabled()||!["owner","counterparty"].includes(room.side))return null;
 const client=await createClient();
 const {data:updates,error}=await client.from("business_deal_progress").select("id,body,created_at").eq("deal_id",room.deal.id).order("created_at",{ascending:false}).limit(100);
 if(error||!updates)return <section className="panel"><h2>Shared planning updates</h2><p role="status">Updates unavailable.</p></section>;
 const businessLink=scope.kind==="business"&&room.side==="owner"?`/business/${encodeURIComponent(scope.slug)}/projects`:null;
 if(!updates.length)return businessLink&&["ready_for_agreement","agreed","execution_ready","in_progress"].includes(room.deal.status)?<section className="panel" style={{marginTop:16}}><h2>Plan business work</h2><p>Prepare or open the internal planning project without advancing the commercial deal.</p><Link href={businessLink}>Open execution centre →</Link></section>:null;
 const {data:acks,error:ackError}=await client.from("business_deal_progress_ack").select("progress_id").eq("actor_id",room.actorId).in("progress_id",updates.map(u=>u.id));
 if(ackError||!acks)return <section className="panel"><h2>Shared planning updates</h2><p role="status">Acknowledgement records unavailable.</p></section>;
 return <section className="panel" style={{marginTop:16}}><h2>Shared planning updates</h2><p className="muted">Only explicitly shared notes. These do not confirm commercial work or delivery.</p>{updates.map(u=><article key={u.id} style={{marginTop:12,overflowWrap:"anywhere"}}><p style={{whiteSpace:"pre-wrap"}}>{u.body}</p><p className="muted">{new Date(u.created_at).toLocaleDateString("en-US",{timeZone:"UTC"})}</p>{room.side==="counterparty"&&(acks.some(a=>a.progress_id===u.id)?<p>Reviewed by you</p>:<ProgressAckForm scope={scope} dealId={room.deal.id} progressId={u.id}/>)}</article>)}</section>;
}
