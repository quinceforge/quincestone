import { KnowledgePage as View } from "@/components/business/workspace/knowledge";
import { getCurrentWorkspace } from "@/lib/workspace-context";

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [context, { status }] = await Promise.all([getCurrentWorkspace(), searchParams]);
  return context ? <View context={context} status={status} /> : null;
}
