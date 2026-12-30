import { TracesPage as View } from "@/components/business/workspace/traces";
import { getCurrentWorkspace } from "@/lib/workspace-context";

export default async function Page() {
  const context = await getCurrentWorkspace();
  return context ? <View context={context} /> : null;
}
