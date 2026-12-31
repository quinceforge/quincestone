import Link from "next/link";
import { EdgeRunPanel } from "@/components/EdgeRunPanel";
import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function BusinessDemandPage({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace: slug } = await params;
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("interactions")
    .select("id,created_at,source,status,message,customer_id,trace_id")
    .eq("workspace_id", authority.workspace.id)
    .order("created_at", { ascending: false })
    .limit(25);
  const root = `/business/${encodeURIComponent(slug)}`;
  return <section className="page-section">
    <span className="eyebrow">Business / Customer demand</span>
    <h1>Customer activity</h1>
    <p className="lede">Record and review customer enquiries for {authority.workspace.name}.</p>
    <p><Link href={root}>← Business overview</Link> · <Link href={`${root}/customers`}>Customers</Link></p>
    <EdgeRunPanel key={`${authority.user.id}:${authority.workspace.id}`} workspace={authority.workspace.slug} workspaceId={authority.workspace.id} actorId={authority.user.id} />
    {error ? <div className="panel panel-empty" role="status"><h2>Activity unavailable</h2><p>Customer interactions could not be loaded. No activity total is being inferred.</p></div>
      : !data?.length ? <div className="panel panel-empty"><h2>No recorded interactions</h2><p>Connect an authorized customer-demand source to begin collecting activity.</p><Link href="/integrations">Review integrations →</Link></div>
      : <div className="record-list" aria-label="Recent customer interactions">
          {data.map(item => <article className="record" key={item.id}><div><div className="panel-kicker">{item.status}</div><h2>{new Date(item.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC</h2><p style={{ overflowWrap: "anywhere" }}>{item.message}</p><p className="muted">{item.source} · {item.customer_id ? "Customer linked" : "No linked customer"} · {item.trace_id ? "Trace recorded" : "No trace recorded"}</p></div></article>)}
        </div>}
  </section>;
}
