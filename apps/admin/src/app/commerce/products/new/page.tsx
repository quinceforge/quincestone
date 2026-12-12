import Link from "next/link";
import { requirePlatformRole } from "@/lib/platform-authority";
import { DraftForm } from "./draft-form";

export const dynamic = "force-dynamic";
export default async function NewProductPage() {
  try { await requirePlatformRole("operator"); }
  catch { return <main className="main"><div className="content"><div className="eyebrow">COMMERCE / AUTHORITY REQUIRED</div><h1>Product authoring is unavailable.</h1><p className="lede">Sign in with an authorized Quincestone operations identity.</p><Link className="text-link" href="/commerce">Back to commerce</Link></div></main>; }
  return <main className="main"><div className="content"><Link className="text-link" href="/commerce">← Commerce</Link><div className="eyebrow">COMMERCE / PRODUCT AUTHORING</div><h1>Create a private product draft.</h1><p className="lede">Start with verified information you have. The product will remain private and blocked from publication until its evidence and launch gates are approved.</p><DraftForm /></div></main>;
}
