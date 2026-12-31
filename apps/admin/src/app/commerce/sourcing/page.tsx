import { fixedPriceFor } from "@/lib/cj-fixed";
import alternatives from "@/lib/cj-alternatives.json";
import selection from "@quincestone/config/cj-selection.json";
import Link from "next/link";
import { requirePlatformRole } from "@/lib/platform-authority";
import { getCJDevClient } from "@/lib/cj-dev";
import { isCJDevEnabled } from "@/lib/cj-commerce";
import { CJDraftForm } from "./draft-form";

export const dynamic = "force-dynamic";
type Params = { q?:string|string[]; pid?:string|string[]; vid?:string|string[]; destination?:string|string[] };
const one=(v:string|string[]|undefined)=>typeof v==="string"?v:"";
const usd=(n:number)=>"USD "+(n/100).toFixed(2);

export default async function SourcingPage({searchParams}:{searchParams:Promise<Params>}) {
  try { await requirePlatformRole("operator"); }
  catch { return <main className="main"><div className="content"><h1>Supplier sourcing unavailable.</h1><p>Platform operator authority is required.</p><Link href="/commerce">Back to Commerce</Link></div></main>; }
  if (!isCJDevEnabled(process.env)) return <main className="main"><div className="content"><Link href="/commerce">Back to Commerce</Link><h1>Supplier sourcing</h1><Selection/><p role="status">CJ is not configured for this environment. Only the protected Quincestone Dev preview can enable the pilot.</p></div></main>;
  const s=await searchParams;
  const q=one(s.q),pid=one(s.pid),vid=one(s.vid),destination=one(s.destination)||"US";
  let error="";
  let products:Awaited<ReturnType<ReturnType<typeof getCJDevClient>["search"]>>=[];
  let variants:Awaited<ReturnType<ReturnType<typeof getCJDevClient>["variants"]>>=[];
  let variant:Awaited<ReturnType<ReturnType<typeof getCJDevClient>["variant"]>>|null=null;
  let methods:Awaited<ReturnType<ReturnType<typeof getCJDevClient>["freight"]>>=[];
  try {
    const cj=getCJDevClient();
    if(vid) {variant=await cj.variant(vid);methods=await cj.freight(vid,"CN",destination);}
    else if(pid) variants=await cj.variants(pid);
    else if(q) products=await cj.search(q);
  } catch {error="CJ data could not be confirmed. Check the connection or try again later.";}
  const uniqueMethods=methods.filter((m,i,a)=>a.filter(x=>x.method===m.method).length===1);
  return <main className="main"><div className="content">
    <Link href="/commerce" className="text-link">← Commerce</Link>
    <h1>Supplier sourcing</h1><Selection/><p className="lede">CJdropshipping · protected Dev pilot. Inspect exact variants and estimates before creating a private product draft.</p>
    <form className="section draft-form" method="get">
      <label>Find products<input name="q" required maxLength={80} defaultValue={q} placeholder="Travel organizer"/></label>
      <button className="draft-submit">Search CJ catalogue</button>
    </form>
    {error&&<p role="alert">{error} <Link href="/commerce/sourcing">Start another search</Link></p>}
    {q&&!error&&!pid&&!vid&&<section className="section"><h2>Supplier product candidates</h2>
      {!products.length&&<p>No matching products returned.</p>}
      {products.map(p=><article key={p.pid}><h3>{p.title}</h3><p>Supplier SKU: {p.sku}</p><Link className="text-link" href={"/commerce/sourcing?pid="+encodeURIComponent(p.pid)}>Inspect exact variants →</Link></article>)}</section>}
    {pid&&!error&&!vid&&<section className="section"><h2>Exact variants</h2>
      {!variants.length&&<p>No variants returned.</p>}
      {variants.map(v=><article key={v.vid}><h3>{v.title}</h3><p>{v.sku} · {usd(v.productMinor)} supplier estimate</p><Link className="text-link" href={"/commerce/sourcing?vid="+encodeURIComponent(v.vid)}>Check availability and shipping →</Link></article>)}</section>}
    {variant&&!error&&<section className="section"><h2>{variant.title}</h2><p>{variant.sku} · {usd(variant.productMinor)} supplier estimate</p><p>Reported CJ China warehouse inventory: {variant.stock===null?"Unavailable":variant.stock}. Not reserved.</p>
      <form method="get" className="draft-form"><input type="hidden" name="vid" value={variant.vid}/><label>Destination country (ISO code)<input name="destination" required pattern="[A-Z]{2}" maxLength={2} defaultValue={destination}/></label><button className="draft-submit">Quote shipping from China</button></form>
      <h3>Estimated shipping for one unit</h3><p>Carrier estimates are not delivery guarantees or final landed costs. Taxes and other charges may still apply.</p>
      {!methods.length&&<p>No shipping quote returned.</p>}
      {methods.map((m,i)=><p key={m.method+":"+i}>{m.method} · {usd(m.shippingMinor)} · {m.transit} days quoted</p>)}
    </section>}
    {variant&&!error&&variant.stock!==null&&variant.stock>0&&uniqueMethods.length>0&&<CJDraftForm fixedPrice={fixedPriceFor(variant.pid)} key={variant.vid+destination} vid={variant.vid} destination={destination} productMinor={variant.productMinor} methods={uniqueMethods}/>}
    <p>Actual supplier order placement, stock automation, realized profit and supplier mapping are not enabled. Existing publication and payment controls remain authoritative.</p>
  </div></main>;
}

function Selection() {
  return <details className="section">
    <summary>Review 15 CJ listings and proposed fixed USD prices</summary>
    <p>Private selection. Verify the exact variant, destination, stock and media rights before approval.</p>
    {selection.map(item => <article key={item.pid}>
      <h3>{item.name} · {usd(item.usdCents)}</h3>
      <p>{item.candidateOption ?? item.candidateSku} · {item.variantId ?? "Variant ID pending"}</p>
      <a href={item.url} rel="noreferrer">CJ listing {item.pid}</a>
      {isCJDevEnabled(process.env) && <Link className="text-link" href={"/commerce/sourcing?pid="+item.pid}> Inspect variants →</Link>}
      {alternatives.filter(alt=>alt.alternativeTo===item.pid).map(alt=>
        <details key={alt.pid}>
          <summary>Private alternative · {alt.name} · {usd(alt.usdCents)}</summary>
          <p>Different listing, excluded from Shop. Confirm stock, shipping, rights and product suitability.</p>
          <p>{alt.candidateOption} · {alt.candidateSku} · {alt.variantId}</p>
          <a href={alt.url} rel="noreferrer">CJ listing {alt.pid}</a>
          {isCJDevEnabled(process.env) && <Link className="text-link" href={"/commerce/sourcing?vid="+alt.variantId}> Inspect alternative →</Link>}
        </details>)}
    </article>)}
  </details>;
}
