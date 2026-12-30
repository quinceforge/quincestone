import { businessActivityDate } from "@/lib/business-overview";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceContext } from "@/lib/workspace-context";

export async function WorkflowsPage({ context }: { context: WorkspaceContext }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("intelligence_traces").select("id, workflow, created_at")
    .eq("workspace_id", context.workspace.id)
    .order("created_at", { ascending: false }).limit(25);

  const routes = (data ?? []).flatMap((trace) => {
    const workflow = trace.workflow as { name?: unknown; route?: unknown; status?: unknown } | null;
    if (typeof workflow?.name !== "string" || !workflow.name.trim()) return [];
    return [{
      id: trace.id,
      name: workflow.name,
      route: typeof workflow.route === "string" ? workflow.route : null,
      status: typeof workflow.status === "string" ? workflow.status : null,
      createdAt: trace.created_at,
    }];
  });

  return (
    <section className="page-stack business-dashboard">
      <h1>Workflows</h1>
      <p className="muted">See the workflow routes recorded for this business’s recent Edge activity.</p>
      {error ? <p role="alert">Workflow activity could not be loaded. Try refreshing the page.</p> :
        routes.length ? (
          <ul className="business-records">
            {routes.map((route) => (
              <li key={route.id}>
                <div>
                  <strong>{route.name}</strong>
                  <p className="muted">{[route.route, route.status].filter(Boolean).join(" · ")}</p>
                </div>
                <time dateTime={route.createdAt}>{businessActivityDate(route.createdAt)}</time>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No routes were recorded in the latest Edge activity.</p>}
    </section>
  );
}
