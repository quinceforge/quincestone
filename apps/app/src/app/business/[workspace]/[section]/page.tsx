import { notFound } from "next/navigation";
import { IntegrationsPage } from "@/components/business/workspace/integrations";
import { InteractionsPage } from "@/components/business/workspace/interactions";
import { KnowledgePage } from "@/components/business/workspace/knowledge";
import { OperationsPage } from "@/components/business/workspace/operations";
import { PoliciesPage } from "@/components/business/workspace/policies";
import { EscalationsPage } from "@/components/business/workspace/reviews";
import { BusinessSettingsPage } from "@/components/business/workspace/settings";
import { TracesPage } from "@/components/business/workspace/traces";
import { WorkflowsPage } from "@/components/business/workspace/workflows";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { businessTools } from "@/lib/business-navigation";

export default async function BusinessTool({
  params, searchParams,
}: {
  params: Promise<{ workspace: string; section: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { workspace, section } = await params;
  if (!businessTools.some((tool) => tool.path === section)) notFound();

  const [context, { status }] = await Promise.all([getAuthorizedBusinessBySlug(workspace), searchParams]);
  if (!context) notFound();

  switch (section) {
    case "integrations": return <IntegrationsPage key={context.workspace.id} context={context} scoped />;
    case "interactions": return <InteractionsPage key={context.workspace.id} context={context} scoped />;
    case "knowledge": return <KnowledgePage context={context} scoped status={status} />;
    case "operations": return <OperationsPage context={context} />;
    case "policies": return <PoliciesPage context={context} scoped status={status} />;
    case "reviews": return <EscalationsPage context={context} scoped />;
    case "settings": return <BusinessSettingsPage context={context} />;
    case "traces": return <TracesPage context={context} />;
    case "workflows": return <WorkflowsPage context={context} />;
    default: notFound();
  }
}
