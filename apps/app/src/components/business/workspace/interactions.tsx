import { EdgeRunPanel } from "@/components/EdgeRunPanel";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceContext } from "@/lib/workspace-context";

export async function InteractionsPage({ context }: { context: WorkspaceContext; scoped?: boolean }) {
  const supabase = await createClient();
  const { data: interactions, error } = await supabase
    .from("interactions")
    .select("id, source, status, intent, created_at, customer_id, trace_id")
    .eq("workspace_id", context.workspace.id)
    .order("created_at", { ascending: false })
    .limit(25);

  const hasData = !error && (interactions?.length ?? 0) > 0;

  return (
    <section className="page-section">
      <div className="eyebrow">Intelligence · {context.workspace.name}</div>
      <h1>Interactions</h1>
      <p className="lede">Customer demand enters Quincestone as an interaction. Edge now turns that interaction into a governed intent, qualification, policy decision, workflow route, proposed action and recorded outcome.</p>

      <EdgeRunPanel key={`${context.user.id}:${context.workspace.id}`} workspace={context.workspace.slug} workspaceId={context.workspace.id} actorId={context.user.id} />

      {error ? <p role="alert">These records could not be loaded. Try refreshing the page.</p> : hasData ? (
        <div className="record-list" aria-label="Recent customer interactions">
          {interactions!.map((interaction) => (
            <article className="record" key={interaction.id}>
              <div>
                <div className="panel-kicker">{interaction.status}</div>
                <h2>{interaction.source}</h2>
                <p className="empty">{new Date(interaction.created_at).toLocaleString()} · {interaction.customer_id ? "Known customer" : "No customer linked"}{interaction.trace_id ? " · Edge trace recorded" : ""}</p>
              </div>
              <div className="record-meta">{interaction.id.slice(0, 8)}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel panel-empty">
          <div className="panel-kicker">Workspace state</div>
          <h2>No interactions yet</h2>
          <p className="empty">There are no recorded interactions for this business. Run a governed Edge interaction above to create the first operational record.</p>
        </div>
      )}
    </section>
  );
}
