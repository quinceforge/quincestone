import { OperationsPage as View } from "@/components/business/workspace/operations";
import { getCurrentWorkspace } from "@/lib/workspace-context";

export default async function Page() {
  const context = await getCurrentWorkspace();
  return context ? <View context={context} /> : null;
}
