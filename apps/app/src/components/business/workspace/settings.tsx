import Link from "next/link";
import { businessPath } from "@/lib/business-navigation";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceContext } from "@/lib/workspace-context";

const roles = [["owner", "Owners"], ["admin", "Admins"], ["member", "Members"]] as const;

export async function BusinessSettingsPage({ context }: { context: WorkspaceContext }) {
  const supabase = await createClient();
  const counts = await Promise.all(roles.map(async ([role, label]) => {
    const result = await supabase.from("workspace_members").select("id", { head: true, count: "exact" })
      .eq("workspace_id", context.workspace.id).eq("role", role);
    return { label, count: result.error ? null : result.count };
  }));

  return (
    <div className="page-stack business-dashboard">
      <h1>Business settings</h1>
      <section className="panel business-attention">
        <h2>{context.workspace.name}</h2>
        <p className="muted">Your role in this business is <strong>{context.role}</strong>.</p>
        <Link className="business-row-link" href={businessPath(context.workspace.slug, "setup")}>Open business profile</Link>
      </section>
      <section aria-labelledby="business-team-heading">
        <h2 id="business-team-heading" className="business-heading">Team access</h2>
        <dl className="business-records business-details">
          {counts.map(({ label, count }) => <div key={label}><dt>{label}</dt><dd>{count ?? "Unavailable"}</dd></div>)}
        </dl>
      </section>
    </div>
  );
}
