import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { businessPath, businessTools } from "@/lib/business-navigation";

const areas = [
  { name: "Customers", description: "Customer enquiries and relationship history.", paths: ["interactions"] },
  { name: "Work", description: "Human decisions, workflow progress and operational evidence.", paths: ["reviews", "workflows", "operations", "traces"] },
  { name: "Commerce & Finance", description: "Commercial operations are being developed. No billing or payment capability is implied.", paths: [] },
  { name: "Intelligence", description: "Approved knowledge and the policies that guide recommendations.", paths: ["knowledge", "policies"] },
  { name: "Settings", description: "Workspace configuration and authorized integrations.", paths: ["integrations", "settings"] },
] as const;

export default async function BusinessTools({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const context = await getAuthorizedBusinessBySlug(workspace);
  if (!context) notFound();

  return (
    <div className="page-stack business-dashboard">
      <h1>Business tools</h1>
      <p className="muted">Your operating tools, organized around customer needs and accountable work. Features under development are not available for live transactions.</p>
      {areas.map(area => (
        <section key={area.name} aria-labelledby={`business-area-${area.name.replace(/[^a-z]/gi, "-").toLowerCase()}`}>
          <h2 className="business-heading" id={`business-area-${area.name.replace(/[^a-z]/gi, "-").toLowerCase()}`}>{area.name}</h2>
          <p className="muted">{area.description}</p>
          {area.paths.length === 0 ? <p className="muted">Not yet available in this workspace.</p> : (
            <ul className="business-records">
              {area.paths.map(path => {
                const tool = businessTools.find(item => item.path === path);
                if (!tool) return null;
                return <li key={path}><div>
                  <Link className="business-row-link" href={businessPath(context.workspace.slug, path)}>{tool.label}</Link>
                  <p className="muted">{tool.description}</p>
                </div></li>;
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
