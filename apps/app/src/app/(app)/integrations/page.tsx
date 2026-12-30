import { IntegrationsPage as View } from "@/components/business/workspace/integrations";
import { getCurrentWorkspace } from "@/lib/workspace-context";

export default async function Page() {
  const context = await getCurrentWorkspace();
  return context ? <View context={context} /> : null;
}
