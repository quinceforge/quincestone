import { DealsPortfolio } from "@/components/account/deals-portfolio";
export const dynamic = "force-dynamic";
export default function Page() { return <DealsPortfolio scope={{ kind: "personal" }} base="/account/deals" />; }
