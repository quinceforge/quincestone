import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { businessPath, businessTools } from "@/lib/business-navigation";

export default async function BusinessTools({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const context = await getAuthorizedBusinessBySlug(workspace);
  if (!context) notFound();

  return (
    <div className="page-stack business-dashboard">
      <h1>Business tools</h1>
      <ul className="business-records">
        {businessTools.map((tool) => (
          <li key={tool.path}>
            <div>
              <Link className="business-row-link" href={businessPath(context.workspace.slug, tool.path)}>{tool.label}</Link>
              <p className="muted">{tool.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
