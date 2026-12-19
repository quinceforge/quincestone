import { BusinessSettingsPage } from "@/components/business/workspace/settings";
import { getCurrentWorkspace } from "@/lib/workspace-context";

export default async function Page() {
  const context = await getCurrentWorkspace();
  return context ? <BusinessSettingsPage context={context} /> : null;
}
