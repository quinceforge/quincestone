import { EdgeInstallationsPanel } from "@/components/EdgeInstallationsPanel";

import type { WorkspaceContext } from "@/lib/workspace-context";

export function IntegrationsPage({ context, scoped = false }: { context: WorkspaceContext; scoped?: boolean }) {
  return <section className="page-section">
    <div className="eyebrow">Platform</div>
    <h1>Integrations</h1>
    <p className="lede">Connect approved business systems to the Quincestone operating layer without exposing provider credentials to the browser.</p>
    <EdgeInstallationsPanel workspace={scoped ? context.workspace.slug : undefined} assetUrl={process.env.NEXT_PUBLIC_EDGE_ASSET_URL ?? ""} gatewayUrl={process.env.NEXT_PUBLIC_EDGE_GATEWAY_URL ?? ""} />
  </section>;
}
