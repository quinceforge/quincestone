import { AppDealDetails } from "@/components/account/deals-portfolio";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ dealId: string }> }) {
  const { dealId } = await params;
  return <AppDealDetails scope={{ kind: "personal" }} base="/account/deals" dealId={dealId} />;
}
