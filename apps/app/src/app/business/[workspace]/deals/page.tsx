import { DealsPortfolio } from "@/components/account/deals-portfolio";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace: slug } = await params;
  return <DealsPortfolio scope={{ kind: "business", slug }} base={`/business/${encodeURIComponent(slug)}/deals`} />;
}
