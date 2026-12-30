import { WorkflowsPage } from "@/components/business/workspace/workflows";
import { getCurrentWorkspace } from "@/lib/workspace-context";

export default async function Page() {
  const context = await getCurrentWorkspace();
  return context ? <WorkflowsPage context={context} /> : null;
}
