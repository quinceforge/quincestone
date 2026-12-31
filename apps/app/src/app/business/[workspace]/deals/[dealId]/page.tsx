import { AppDealDetails } from "@/components/account/deals-portfolio";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ workspace: string; dealId: string }> }) {
  const { workspace: slug, dealId } = await params;
  return <AppDealDetails scope={{ kind: "business", slug }} base={`/business/${encodeURIComponent(slug)}/deals`} dealId={dealId} />;
}
