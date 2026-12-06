import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient, createCommerceClient } from "@/lib/commerce";
import { reviewGates } from "@/lib/catalog-command";
import { CommandForm } from "./command-form";
export const dynamic="force-dynamic";

export default async function ManageProduct({params}:{params:Promise<{id:string}>}) {
  try {await requirePlatformRole("operator");} catch {return <main className="main"><div className="content"><h1>Authority required.</h1><p>Sign in with an authorized operations identity.</p></div></main>;}
  const {id}=await params;
  const db=createCommerceAuthorityClient();
  const [product,content,variants,qa,ready]=await Promise.all([
    db.from("commerce_products").select("id,name,slug,description,publication_state,merchandising_status,lifecycle_status,updated_at").eq("id",id).maybeSingle(),
    db.from("commerce_product_content").select("headline,short_description").eq("product_id",id).maybeSingle(),
    db.from("commerce_variants").select("id,sku,currency,price_amount,status").eq("product_id",id).order("sku"),
    db.from("commerce_product_qa").select("*").eq("product_id",id).maybeSingle(),
    (await createCommerceClient()).rpc("commerce_product_ready_for_publication",{target_product:id})
  ]);
  if(product.error||content.error||variants.error||qa.error||ready.error) return <main className="main"><div className="content"><h1>Product operations unavailable.</h1><p role="alert">Required evidence could not be loaded. Changes are disabled.</p><Link href="/commerce">Back to commerce</Link></div></main>;
  const p=product.data;
  if(!p) notFound();
  let admin=false;
  try {await requirePlatformRole("admin");admin=true;} catch {}
  const editable=p.publication_state==="private" && ["draft","ready"].includes(p.merchandising_status) && !["active","archived","rejected","paused"].includes(p.lifecycle_status);
  const shared={id:p.id,version:p.updated_at};
  return <main className="main"><div className="content catalog-manage">
    <Link className="text-link" href={`/commerce/products/${id}`}>← Product details</Link>
    <div className="eyebrow">COMMERCE / CONTROLLED AUTHORING</div><h1>{p.name}</h1><p className="lede">Manage private content and SKU records. Every review requires actual evidence; authorized publication is separate.</p>
    <div className="notice"><strong>{p.publication_state.toUpperCase()}</strong><span>{ready.data===true?"Database launch gates pass.":"Database launch gates are incomplete."}</span></div>
    {!editable?<section className="section"><h2>Editing unavailable</h2><p>Only private editable products can be changed here. Published products require a separately governed revision workflow.</p></section>:<>
      <section className="section"><h2>Product content</h2><p>Saving resets content approval and final review.</p>
        <CommandForm {...shared} action="content" button="Save private content">
          <label>Name<input name="name" defaultValue={p.name} maxLength={160} required/></label>
          <label>Headline<input name="headline" defaultValue={content.data?.headline??""} maxLength={160} required/></label>
          <label>Description<textarea name="description" defaultValue={content.data?.short_description??p.description??""} maxLength={2000} rows={5} required/></label>
        </CommandForm>
      </section>
      <section className="section"><h2>Variants and prices</h2><p>Prices use integer minor units (for example, 10000 is 100.00 in NGN). Active variants remain private until approved publication. Saving resets SKU, price and economics approvals.</p>
        {[...(variants.data??[]).filter(v=>v.status!=="archived"),{id:"",sku:"",currency:"NGN",price_amount:null,status:"draft"}].map(v=><CommandForm key={v.id||"new"} {...shared} action="variant" button={v.id?"Save variant":"Add variant"}>
          <input type="hidden" name="variant" value={v.id}/>
          <label>SKU<input name="sku" defaultValue={v.sku} maxLength={80} readOnly={!!v.id} required/></label>
          {v.id?<label>Currency<input name="currency" value={v.currency} readOnly/></label>:<label>Currency<select name="currency" defaultValue={v.currency}>{["NGN","USD","GBP","AED"].map(c=><option key={c}>{c}</option>)}</select></label>}
          <label>Price (minor units)<input name="price" inputMode="numeric" defaultValue={v.price_amount??""} pattern="[0-9]*"/></label>
          <label>Variant availability<select name="active" defaultValue={v.status==="active"?"yes":"no"}><option value="no">Draft</option><option value="yes">Active on approved publication</option></select></label>
        </CommandForm>)}
      </section>
      <section className="section"><h2>QA and human review</h2><p>Review one evidence gate at a time. Only an administrator can make a decision. Do not attest to checks that have not happened.</p>
        <dl className="catalog-review-list">{reviewGates.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{String(qa.data?.[key]??"pending")}</dd></div>)}</dl>
        {admin&&<CommandForm {...shared} action="review" button="Record review decision">
          <label>Gate<select name="gate">{reviewGates.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
          <label>Decision<select name="pass" defaultValue="no"><option value="no">Block / reject</option><option value="yes">Pass based on evidence</option></select></label>
          <label>Evidence reference and reason<textarea name="evidence" minLength={10} maxLength={2000} rows={4} required/></label>
        </CommandForm>}
      </section>
      <section className="section"><h2>Publication</h2><p>Publication is a separate administrator decision and records an atomic audit event.</p>
        {admin&&ready.data===true?<CommandForm {...shared} action="publish" button="Publish approved product"><label className="catalog-confirm"><input type="checkbox" name="confirm" value="yes" required/> I have reviewed the evidence and authorize public visibility.</label></CommandForm>:<p>Publication remains unavailable until every database gate passes and an administrator is signed in.</p>}
      </section>
    </>}
    <p className="lede"><Link className="text-link" href="/commerce/media">Open media review</Link> · Supplier mapping and evidence must be recorded before final readiness.</p>
  </div></main>;
}
