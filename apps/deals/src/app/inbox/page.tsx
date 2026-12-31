import { DecisionForm } from "./decision-form";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { groupDecisions } from "@/lib/decisions";

async function readInbox() {
    const client = await createClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError && authError.name !== "AuthSessionMissingError") throw authError;
    if (!user) return null;
    const { data, error } = await client.from("deal_decisions")
      .select("id,deal_id,title,decision_maker,requested_by,status")
      .eq("status","requested").or(`decision_maker.eq.${user.id},requested_by.eq.${user.id}`)
      .order("created_at",{ascending:false}).limit(100);
    if (error) throw error;
    return groupDecisions(data,user.id);
}
export default async function InboxPage() {
  const groups = await readInbox().catch(() => undefined);
    if (groups === null) return <main className="shell workspace-page"><h1>Decision inbox</h1><Link href="/sign-in">Sign in to see your decisions</Link></main>;
  if (!groups) {
    return <main className="shell workspace-page"><h1>Decision inbox unavailable</h1>
      <p role="alert">We couldn’t check your open decisions.</p><Link href="/inbox">Try again</Link></main>;
  }
  return <main className="shell workspace-page">
    <h1>Decision inbox</h1><p>Up to 100 of your most recent open requests.</p>
    <div className="inbox-sections">{([["Assigned to you",groups.assigned],["Requested by you",groups.requested]] as const).map(([label,rows]) =>
      <section key={label}><h2>{label}</h2>{rows.length ? <ul>{rows.map(row =>
        <li key={row.id}><Link href={`/deals/${row.deal_id}`}>{row.title}</Link>{rows === groups.assigned && <DecisionForm id={row.id}/>}</li>)}</ul> : <p>No open requests here.</p>}</section>)}</div>
    <Link href="/deals">View portfolio</Link>
  </main>;
}
