import Link from "next/link";
import { EdgeInstallationsPanel } from "@/components/EdgeInstallationsPanel";
import { getCurrentWorkspace } from "@/lib/workspace-context";
import { getAuthorizedWorkspaceBySlug } from "@/lib/explicit-workspace-authority";

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<{ workspace?: string }> }) {
  const { workspace: slug } = await searchParams;
  const context = slug ? await getAuthorizedWorkspaceBySlug(slug) : await getCurrentWorkspace();
  return <section className="page-section">
    <div className="eyebrow">Platform</div>
    <h1>Integrations</h1>
    <p className="lede">Connect approved business systems to the Quincestone operating layer without exposing provider credentials to the browser.</p>
    {context
      ? <EdgeInstallationsPanel workspaceSlug={context.workspace.slug} assetUrl={process.env.NEXT_PUBLIC_EDGE_ASSET_URL ?? ""} gatewayUrl={process.env.NEXT_PUBLIC_EDGE_GATEWAY_URL ?? ""} />
      : <p role="status">Select an authorized business before managing integrations. <Link href="/account/businesses">Choose business</Link></p>}
  </section>;
}
