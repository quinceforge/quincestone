import { DealsPortfolio } from "@/components/account/deals-portfolio";
export const dynamic="force-dynamic";
export default function Page(){return <DealsPortfolio scope={{kind:"shared"}} base="/account/deals/shared"/>;}
