"use client";

/* Product media URLs are governed catalog data and are intentionally not given a wildcard Next Image allowlist. */
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useRef, useState } from "react";
import { ShopLink as Link } from "../lib/navigation";
import { departmentLabel, departments, matchesDepartment, normalizeDepartment } from "../lib/departments";
import { supabase } from "../lib/supabase";

type Json = Record<string, unknown>;
type CatalogRow = {
  id: string; slug: string; name: string; description: string | null; collection: string;
  content_eyebrow: string | null; content_headline: string | null; content_subheadline: string | null;
  content_short_description: string | null; content_story: string | null;
  benefit_blocks: Json[] | null; feature_blocks: Json[] | null; specs: Json[] | null; included_items: Json[] | null;
  usage_steps: Json[] | null; faq: Json[] | null; content_shipping: Json | null; content_returns_policy: Json | null;
  variant_id: string; sku: string; option_values: Record<string, string>; price_amount: number | null; currency: string;
  media_id: string | null; asset_url: string | null; media_type: string | null; alt_text: string | null; sort_order: number | null;
};
type Product = Omit<CatalogRow, "variant_id" | "sku" | "option_values" | "price_amount" | "currency" | "media_id" | "asset_url" | "media_type" | "alt_text" | "sort_order"> & { variants: CatalogRow[]; media: CatalogRow[] };

function useCatalog() {
  const [rows, setRows] = useState<CatalogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    const controller=new AbortController();
    const timer=window.setTimeout(()=>{
      if(active){active=false;controller.abort();setError(true);setLoading(false);}
    },5500);
    void (async () => {
      if (!supabase) { setError(true); setLoading(false); return; }
      const { data, error: queryError } = await supabase.from("commerce_catalog").select("*").order("slug").order("sort_order").abortSignal(controller.signal);
      if (!active) return;
      if(queryError || !Array.isArray(data) || data.some(row=>!row || typeof row.id!=="string" || typeof row.name!=="string" || typeof row.variant_id!=="string")){
        setError(true);
        setRows([]);
      }else{
        setError(false);
        setRows(data as CatalogRow[]);
      }
      setLoading(false);
    })().catch(() => { if (active) { setError(true); setLoading(false); } }).finally(()=>clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, []);
  const products = useMemo(() => {
    const map = new Map<string, Product>();
    for (const row of rows) {
      let product = map.get(row.id);
      if (!product) {
        product = { id: row.id, slug: row.slug, name: row.name, description: row.description, collection: row.collection,
          content_eyebrow: row.content_eyebrow, content_headline: row.content_headline, content_subheadline: row.content_subheadline,
          content_short_description: row.content_short_description, content_story: row.content_story, benefit_blocks: row.benefit_blocks,
          feature_blocks: row.feature_blocks, specs: row.specs, included_items: row.included_items, usage_steps: row.usage_steps,
          faq: row.faq, content_shipping: row.content_shipping, content_returns_policy: row.content_returns_policy, variants: [], media: [] };
        map.set(row.id, product);
      }
      if (!product.variants.some((v) => v.variant_id === row.variant_id)) product.variants.push(row);
      if (row.media_id && !product.media.some((m) => m.media_id === row.media_id)) product.media.push(row);
    }
    return [...map.values()];
  }, [rows]);
  return { products, loading, error };
}

function money(amount: number, currency: string) { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount / 100); }
function value(v: unknown) { return typeof v === "string" ? v : ""; }
function blocks(v: Json[] | null) { return Array.isArray(v) ? v : []; }


type Item = { variantId:string; quantity:number };
const cartKey = "qs-commerce-cart";
const savedKey = "qs-shop-saved";

export function readBag(): Item[] {
  const items:unknown = JSON.parse(localStorage.getItem(cartKey) ?? "[]");
  if (!Array.isArray(items) || items.some(x => !x || typeof x.variantId !== "string" || !Number.isInteger(x.quantity) || x.quantity < 1 || x.quantity > 20)
    || new Set(items.map(x => x.variantId)).size !== items.length) throw Error("Invalid bag");
  return items.map(({variantId,quantity})=>({variantId,quantity}));
}

function writeBag(items:Item[]) {
  localStorage.setItem(cartKey, JSON.stringify(items));
  window.dispatchEvent(new Event("qs-cart-change"));
}

function readSaved():string[] {
  const ids:unknown = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
  return Array.isArray(ids) ? ids.filter(id => typeof id === "string") : [];
}

function useSaved() {
  const [ids,set] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => { try { set(readSaved()); } catch { set([]); } };
    sync();
    window.addEventListener("storage",sync);
    window.addEventListener("shop-saved",sync);
    return () => { window.removeEventListener("storage",sync); window.removeEventListener("shop-saved",sync); };
  },[]);
  return ids;
}

function Save({product}:{product:Product}) {
  const active = useSaved().includes(product.id);
  const [failed,set] = useState(false);
  return <><button aria-label={(active?"Unsave ":"Save ")+product.name} aria-pressed={active} onClick={()=>{
    try {
      const ids = readSaved();
      localStorage.setItem(savedKey,JSON.stringify(ids.includes(product.id)?ids.filter(x=>x!==product.id):[...ids,product.id]));
      window.dispatchEvent(new Event("shop-saved"));
      set(false);
    } catch { set(true); }
  }}>{active?"Saved on device":"Save on device"}</button>{failed && <small role="alert">Device storage unavailable.</small>}</>;
}

function picture(p:Product) { return p.media.find(m=>m.asset_url && m.media_type!=="video"); }
function Photo({p}:{p:Product}) {
  const m = picture(p);
  return m?.asset_url ? <img loading="lazy" src={m.asset_url} alt={m.alt_text||p.name}/> : <span className="blank">No photo available</span>;
}
function price(p:Product) {
  const prices=p.variants.filter(x=>x.price_amount&&x.price_amount>0);
  if(!prices.length)return "Price unavailable";
  if(new Set(prices.map(x=>x.currency)).size>1)return "View pricing";
  const amounts=prices.map(x=>x.price_amount!);
  return (new Set(amounts).size>1?"From ":"")+money(Math.min(...amounts),prices[0].currency);
}
function Grid({items}:{items:Product[]}) {
  return <div className="tiles">{items.map(p=><article key={p.id}>
    <Link to={"/product/"+p.slug}><Photo p={p}/><small>{departmentLabel(p.collection)}</small><strong>{p.name}</strong>{price(p)}</Link>
    <Save product={p}/>
  </article>)}</div>;
}
function Notice({loading,error,empty}:{loading:boolean;error:boolean;empty:string}) {
  return <div role="status"><p>{loading?"Loading products…":error?"We couldn’t load the collection.":empty}</p>
    {!loading && error && <button onClick={()=>window.location.reload()}>Try again</button>}</div>;
}

export function ShopEliteHome() {
  const state=useCatalog();
  const available=state.products.length>0;
  return <>
    <section className="hero campaign">
      <div><small>Quincestone Shop</small>
        <h1>Everyday essentials,<br/><em>carefully chosen.</em></h1>
        <a className="action" href="#departments">Browse departments <span aria-hidden="true">↓</span></a>
      </div>
      <img src="/editorial/weekend.webp" width="508" height="508" alt="Editorial still life of travel essentials in forest green and titanium"/>
    </section>
    <section id="departments"><h2>Shop by department</h2><div className="gallery">
      {departments.map(d=><Link key={d.id} to={"/"+d.id}><img src={"/editorial/"+d.id+".webp"} width="508" height="508" alt=""/><strong>{d.label}<span aria-hidden="true">↗</span></strong></Link>)}
    </div></section>
    {available&&<section className="shelf"><h2>In the shop</h2>
      <Grid items={state.products.slice(0,8)}/><Link to="/products">Browse the full collection →</Link>
    </section>}
    {available&&<section className="shopHelp"><h2>Need help choosing?</h2><Link to="/compare">Compare products →</Link><Link to="/contact">Ask the shop →</Link></section>}
    <section className="bulk"><div>
      <h2>Buying in quantity?</h2>
      <p>Tell us what you need, how many and where to deliver. Availability and pricing require a separate quote.</p>
      {!available&&!state.loading&&<div className="availability">
        <Notice {...state} empty="There are no products available right now."/>
      </div>}
    </div>
      <Link className="action" to="/sourcing">Request a quote →</Link></section>
  </>;
}

export function ShopEnquiry({bulk=false,initialItem=""}:{bulk?:boolean;initialItem?:string}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [draft,setDraft]=useState("");
  const [reference,setReference]=useState("");
  const [started]=useState(()=>Date.now());
  const [item,setItem]=useState(initialItem);
  return <section className="enquiry">
    <div><small>Quincestone Shop</small><h1>{bulk?"Request a quote":"Contact the shop"}</h1>
      <p>{bulk?"Tell us what you need. We’ll review your request before confirming price or availability.":"Include your order number if you have one. Please leave out card and payment details."}</p>
      <a href="mailto:hello@quincestone.com">hello@quincestone.com</a></div>
    {reference?<div role="status"><h2>Request received</h2><p>Reference {reference}</p><Link to="/">Back to Shop</Link></div>:
    <form onInput={()=>{setDraft("");setError("");}} onSubmit={async e=>{
      e.preventDefault();
      if(busy)return;
      const f=new FormData(e.currentTarget);
      const get=(k:string)=>String(f.get(k)||"").trim();
      if(!started||Date.now()-started<2500||get("company_site")||get("name").length<2||get("message").length<10||(bulk&&(!get("destination")||!get("item")))){
        setError("Check your details and include at least 10 characters in your message.");return;
      }
      const message=bulk?["Shop sourcing request",get("item"),"Quantity: "+get("quantity"),"Destination: "+get("destination"),get("message")].join("\n"):"Shop enquiry\n"+get("message");
      setBusy(true);setError("");setDraft("");
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),9000);
      try{
        if(!supabase)throw Error();
        const payload={name:get("name"),email:get("email").toLowerCase(),company:"",website:"",company_site:"",contact_reason:"general",message};
        const {data,error,status}=await supabase.rpc("submit_public_form",{submission_kind:"contact_messages",payload}).abortSignal(controller.signal);
        // Only a missing function permits the older anonymous, insert-only path.
        // Never repeat an ambiguous or rejected submission.
        if(status===404 && error?.code==="PGRST202"){
          const id=crypto.randomUUID();
          const receipt=await supabase.from("contact_messages").insert({...payload,id}).abortSignal(controller.signal);
          if(receipt.error||receipt.status!==201)throw Error();
          setReference(id);
        }else{
          if(error||typeof data!=="string"||!data.trim())throw Error();
          setReference(data);
        }
      }catch{setError("We couldn’t confirm receipt. Open your email app to review and send the request, or copy the details below.");
        setDraft([get("name"),get("email"),"",message].join("\n"));
      }
      finally{clearTimeout(timer);setBusy(false);}
    }}>
      <input type="hidden" name="company_site"/>
      {bulk&&<><label>Product<input name="item" value={item} onChange={e=>setItem(e.target.value)} required maxLength={160}/></label>
      <label>Quantity<input name="quantity" type="number" min="1" max="999999999" required/></label>
      <label>Delivery city and country<input name="destination" required maxLength={150}/></label></>}
      <label>Name<input autoComplete="name" name="name" required minLength={2} maxLength={100}/></label>
      <label>Email<input autoComplete="email" type="email" name="email" required maxLength={254}/></label>
      <label>{bulk?"Specifications and timing":"How can we help?"}<textarea name="message" rows={4} minLength={10} maxLength={1400} required/></label>
      {error&&<p role="alert">{error}</p>}
      {draft&&<div>
        <a className="action" href={"mailto:hello@quincestone.com?subject="+encodeURIComponent(bulk?"Shop quote request":"Shop enquiry")+"&body="+encodeURIComponent(draft)}>Open email draft</a>
        <label>Request details<textarea readOnly rows={6} value={draft} onFocus={e=>e.target.select()}/></label>
      </div>}
      <button disabled={busy} className="action">{busy?"Sending…":bulk?"Send quote request":"Send message"}</button>
    </form>}
  </section>;
}

const guides:Record<string,[string,string,string,string]> = {
  drive:["Car vacuum","Where do you clean most?","For narrow seat gaps, check the crevice attachment and nozzle width.","For longer sessions, compare run time at the suction setting you expect to use."],
  home:["Home organiser","Will it fit?","Measure the usable width, height and depth of your shelf or drawer.","Leave room for handles, hinges and space to lift the organiser out."],
  pet:["Pet water fountain","How easy is it to clean?","Check whether you can remove the pump and reach the inside corners.","Compare refill capacity, replacement filters and the cost of maintaining them."],
  travel:["Compression backpack","Will it fit on board?","Check your airline’s size limits against the packed bag, including handles.","Compression saves space. Weigh your packed bag separately before flying."],
  work:["Desk lighting","Where do you need light?","Measure the reach from the lamp base to your keyboard or reading area.","Check desk thickness for a clamp mount and look for adjustable brightness."]
};
function DepartmentGuide({category}:{category?:string}){
  const guide=category?guides[category]:null;
  if(!guide)return <div className="guidance"><h2>Explore buying guides</h2><div className="gallery">{departments.map(d=><Link key={d.id} to={"/"+d.id}><img src={"/editorial/"+d.id+".webp"} alt=""/><strong>{d.label} ↗</strong></Link>)}</div></div>;
  const [item,title,first,second]=guide;
  return <div className="guidance">
    <small>Buying guide · {item}</small><h2>{title}</h2>
    <p>{first}</p><p>{second}</p>
    <Link className="action" to={"/sourcing?item="+encodeURIComponent(item)}>Request a quote →</Link>
    <Link to="/contact">Ask the shop →</Link>
  </div>;
}

export function ShopEliteCollection({collection,search=false,saved=false}:{collection?:string;search?:boolean;saved?:boolean}) {
  const state=useCatalog();
  const ids=useSaved();
  const dept=departments.find(d=>d.id===normalizeDepartment(collection||""));
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("");
  const [order,setOrder]=useState("");
  useEffect(()=>{ const sync=()=>setQuery(new URLSearchParams(window.location.search).get("q")||""); sync(); window.addEventListener("popstate",sync); return ()=>window.removeEventListener("popstate",sync); },[]);
  const items=state.products.filter(p=>(!saved||ids.includes(p.id)) && matchesDepartment(p.collection,dept?.id||filter)
    && query.trim().toLowerCase().split(/\s+/).every(token=>[p.name,departmentLabel(p.collection),p.description,p.content_short_description,...p.variants.map(v=>v.sku)].join(" ").toLowerCase().includes(token)));
  const single=new Set(items.flatMap(p=>p.variants.map(v=>v.currency))).size<=1;
  const lowest=(p:Product)=>Math.min(...p.variants.map(v=>v.price_amount&&v.price_amount>0?v.price_amount:Infinity));
  if(order==="name") items.sort((a,b)=>a.name.localeCompare(b.name));
  else if(order && single) items.sort((a,b)=>{
    const x=lowest(a),y=lowest(b);
    if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(x)===Number.isFinite(y)?0:Number.isFinite(x)?-1:1;
    return order==="low"?x-y:y-x;
  });
  return <section>{dept&&<div className="category"><img alt="" src={"/editorial/"+dept.id+".webp"}/></div>}<h1>{saved?"Saved on this device":search?"Search":dept?.label||"All products"}</h1>
    {dept && <p>{dept.description}</p>}
    {!state.loading&&!state.error&&!state.products.length&&!saved&&!search?<><p role="status">No products available here yet.</p><DepartmentGuide category={dept?.id}/></>:<><div className="filters"><label>Search products<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      {!dept&&<label>Department<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All departments</option>{departments.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label>}
      <label>Sort by<select value={!single&&order!=="name"?"":order} onChange={e=>setOrder(e.target.value)}><option value="">Collection order</option><option value="name">Name</option>{single&&<><option value="low">Price, low first</option><option value="high">Price, high first</option></>}</select></label>
      <Link to="/compare">Compare products</Link></div>
    {items.length ? <><p role="status">{items.length} {items.length===1?"product":"products"}</p><Grid items={items}/></> :
    <><Notice {...state} empty={!state.products.length?"No products available here yet.":query||filter?"No matching products.":saved?"No saved products available.":"No products available here yet."}/>
    {(query||filter)&&<button onClick={()=>{setQuery("");setFilter("");}}>Clear filters</button>} <Link to="/products">Browse all products</Link> · <Link to="/sourcing">Request a quote</Link></>}
    </>}
  </section>;
}
export function ShopEliteSearch(){return <ShopEliteCollection search/>;}

function details(p:Product) {
  return [...blocks(p.specs),...blocks(p.feature_blocks),...blocks(p.benefit_blocks),...blocks(p.included_items),...blocks(p.usage_steps),...blocks(p.faq)]
    .filter(Boolean).map(x=>[value(x.title)||value(x.label)||value(x.name)||value(x.question),value(x.value)||value(x.text)||value(x.description)||value(x.answer)||value(x)]).filter(x=>x.some(Boolean));
}

export function ShopEliteCompare({initialId=""}:{initialId?:string}){
  const state=useCatalog();
  const [ids,set]=useState<string[]>(initialId?[initialId]:[]);
  const chosen=state.products.filter(p=>ids.includes(p.id));
  const labels=[...new Set(chosen.flatMap(p=>details(p).map(x=>x[0]).filter(Boolean)))];
  return <section><h1>Compare products</h1><p>Choose up to four products.</p>
    {!state.products.length&&<Notice {...state} empty="No products to compare yet."/>}
    {state.products.map(p=><label key={p.id} className="check"><input type="checkbox" checked={ids.includes(p.id)} disabled={chosen.length>=4&&!ids.includes(p.id)} onChange={e=>set(e.target.checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}/>{p.name}</label>)}
    {!!chosen.length&&<div className="scroll" tabIndex={0}><table><thead><tr><th>Product</th>{chosen.map(p=><th key={p.id}><Link to={"/product/"+p.slug}><Photo p={p}/>{p.name}</Link></th>)}</tr></thead>
    <tbody>{["Price","Department",...labels].map((title,i)=><tr key={i}><th>{title}</th>{chosen.map(p=><td key={p.id}>{i===0?price(p):i===1?departmentLabel(p.collection):details(p).find(x=>x[0]===title)?.[1]||"Unspecified"}</td>)}</tr>)}</tbody></table></div>}
    <Link to="/products">All products</Link></section>;
}

export function ShopEliteProduct({slug}:{slug:string}){
  const state=useCatalog();
  const p=state.products.find(x=>x.slug===slug);
  const [id,set]=useState("");
  const [index,show]=useState(0);
  const zoom=useRef<HTMLDialogElement>(null);
  const [message,say]=useState("");
  if(!p)return <section><Notice {...state} empty="This product is not published."/><Link to="/products">Browse all products</Link></section>;
  const v=p.variants.find(x=>x.variant_id===id)||p.variants[0];
  const photos=p.media.filter(x=>x.asset_url&&x.media_type!=="video");
  const photo=photos[index]||photos[0];
  function add(){
    try {
      const items=readBag();
      const item=items.find(x=>x.variantId===v.variant_id);
      if(item && item.quantity>=20)return say("Limit of 20 per option.");
      if(item)item.quantity++;
      else if(items.length<50)items.push({variantId:v.variant_id,quantity:1});
      else return say("Your bag has reached the 50 option limit.");
      writeBag(items);
      say("Added to your bag.");
    }catch{say("Couldn’t update your bag. Check device storage.");}
  }
  return <section><Link to="/products">All products</Link><div className="pair purchase">
    <div className="viewer">{photo?.asset_url?<img src={photo.asset_url} alt={photo.alt_text||p.name}/>:<Photo p={p}/>}
      {photo?.asset_url&&<><button className="expandPhoto" onClick={()=>zoom.current?.showModal()}>Enlarge image</button>
        <dialog ref={zoom} aria-label={p.name} className="photoDialog">
          <button onClick={()=>zoom.current?.close()}>Close</button>
          <img src={photo.asset_url} alt={photo.alt_text||p.name}/>
          {photos.length>1&&<div><button onClick={()=>show((index+photos.length-1)%photos.length)}>Previous</button>
            <span aria-live="polite">{index+1} of {photos.length}</span>
            <button onClick={()=>show((index+1)%photos.length)}>Next</button></div>}
        </dialog></>}
      {photos.length>1&&photos.map((m,i)=><button key={m.media_id} aria-label={"Image "+(i+1)} aria-pressed={index===i} onClick={()=>show(i)}><img src={m.asset_url!} alt=""/></button>)}</div>
    <div><small>{departmentLabel(p.collection)}</small><h1>{p.name}</h1>
      <strong>{v?.price_amount?money(v.price_amount,v.currency):"Price unavailable"}</strong>
      <p>{p.content_subheadline||p.content_short_description||p.description}</p>
      {p.variants.length>1&&<label>Choose an option<select value={v.variant_id} onChange={e=>{set(e.target.value);say("");}}>{p.variants.map(x=><option key={x.variant_id} value={x.variant_id}>{Object.values(x.option_values||{}).join(" / ")||x.sku}</option>)}</select></label>}
      <button className="action" disabled={!v?.price_amount} onClick={add}>Add to bag</button> <Save product={p}/>
      <div role="status">{message}</div><Link to="/bag">View bag →</Link>
      <div className="decision"><Link to={"/compare?product="+encodeURIComponent(p.id)}>Compare options →</Link>
      <Link to={"/sourcing?item="+encodeURIComponent(p.name+" ("+v.sku+")")}>Request a quantity quote →</Link></div>
      {p.content_story&&<p>{p.content_story}</p>}
      {!!details(p).length&&<details open><summary>Product details</summary>{details(p).map(([k,d],i)=><p key={i}><b>{k}</b> {d}</p>)}</details>}
      <details><summary>Delivery and returns</summary><p>{value(p.content_shipping?.text)||value(p.content_shipping?.description)||"Check delivery options before ordering."}</p>
      <p>{value(p.content_returns_policy?.text)||value(p.content_returns_policy?.description)}</p><Link to="/returns">Return help</Link></details>
    </div></div></section>;
}

export function ShopEliteStandard(){return <section><h1>How we choose</h1><p>We look for products that solve a specific everyday problem. We review specifications, supplier information, pricing and fulfilment before listing an item.</p><Link to="/products">Explore the collection</Link></section>;}
export function ShopEliteFieldNotes(){return <section><h1>Choosing the right product</h1><p>Check the dimensions, materials and compatibility against what you already own. Compare options and confirm delivery requirements before you buy.</p><Link to="/compare">Compare products</Link></section>;}

async function checkoutAttempt(email: string, items: Item[], address:string) {
  const raw = JSON.stringify({ address, email: email.trim().toLowerCase(), items: [...items].sort((a, b) => a.variantId.localeCompare(b.variantId)) });
  const identity = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)))).join("-");
  try {
    const stored = JSON.parse(sessionStorage.getItem("qs-commerce-checkout-attempt") || "null") as { identity?: string; id?: string } | null;
    if (stored?.identity === identity && stored.id) return stored.id;
  } catch { /* A new bounded attempt is safer than accepting malformed browser storage. */ }
  const id = crypto.randomUUID();
  sessionStorage.setItem("qs-commerce-checkout-attempt", JSON.stringify({ identity, id }));
  return id;
}

export function ShopBag(){
  const [destination,setDestination]=useState("");
  const state=useCatalog();
  const [items,set]=useState<Item[]|null>(null);
  const [busy,wait]=useState(false);
  const [message,say]=useState("");
  const [failed,fail]=useState(false);
  useEffect(()=>{
    function sync(){try{set(readBag());fail(false);}catch{fail(true);}}
    sync();
    function resume(){if(new URLSearchParams(location.search).get("checkout")==="cancelled"){
      say("Checkout cancelled. Your bag is still here.");
      try{sessionStorage.removeItem("qs-commerce-checkout-attempt");}catch{fail(true);}
    }
    }
    resume();
    window.addEventListener("storage",sync);
    window.addEventListener("qs-cart-change",sync);
    return ()=>{window.removeEventListener("storage",sync);window.removeEventListener("qs-cart-change",sync);};
  },[]);
  function update(next:Item[]){try{writeBag(next);say("");}catch{say("Unable to save changes on this device.");}}
  if(failed)return <section><h1>Bag unavailable</h1><p>Check browser storage or clear your bag.</p><button onClick={()=>update([])}>Clear bag</button></section>;
  if(!items||state.loading||state.error&&items.length)return <section><h1>Your bag</h1><Notice {...state} loading={!items||state.loading} empty=""/></section>;
  const lines=items.map(item=>{
    const p=state.products.find(x=>x.variants.some(v=>v.variant_id===item.variantId));
    return {item,p,v:p?.variants.find(x=>x.variant_id===item.variantId)};
  });
  const cj=lines.some(({v})=>/^CJ-/i.test(v?.sku??""));
  const us=cj&&destination==="US";
  const valid=lines.every(l=>l.v?.price_amount && l.v.currency===lines[0].v?.currency)&&items.length<=50;
  const total=lines.reduce((sum,l)=>sum+(l.v?.price_amount||0)*l.item.quantity,0);
  return <section><h1>Your bag</h1>{(!valid||!items.length||message.startsWith("Checkout cancelled"))&&<div role="status">{message}</div>}
    {!items.length?<p>Your bag is empty.</p>:<div className="pair"><div>{lines.map(({p,v,item})=><article className="line" key={item.variantId}>
      {p&&<Link to={"/product/"+p.slug}><Photo p={p}/>{p.name}</Link>}
      <p>{v?.price_amount?v.sku+" · "+money(v.price_amount,v.currency):"Unavailable — remove to continue"}</p>
      <label>Quantity<select disabled={busy} value={item.quantity} onChange={e=>update(items.map(x=>x===item?{...x,quantity:Number(e.target.value)}:x))}>{Array.from({length:20},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
      <button disabled={busy} onClick={()=>update(items.filter(x=>x!==item))}>Remove</button></article>)}</div>
      {!valid?<p role="alert">Remove unavailable items, keep one currency and choose up to 50 options.</p>:
      <form onSubmit={async e=>{
        e.preventDefault();
        if(busy)return;
        const {email,...shippingAddress}=Object.fromEntries(new FormData(e.currentTarget));
        wait(true);say("");
        try{
          shippingAddress.country=String(shippingAddress.country).trim().toUpperCase();
          const checkoutAttemptId=await checkoutAttempt(String(email),items,JSON.stringify({shippingAddress,total,currency:lines[0].v?.currency}));
          const response=await fetch("/api/commerce-checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,items,shippingAddress,checkoutAttemptId,expectedSubtotal:total,expectedCurrency:lines[0].v?.currency})});
          const result=await response.json();
          if(response.status===503&&result.code==="checkout_unavailable"){
            wait(false);say("Checkout is temporarily unavailable. Your bag is saved on this device.");return;
          }
          if(response.status===400&&result.code==="delivery_address"){wait(false);say("Check your postal code and include a state for US delivery.");return;}
          if(response.status===409&&result.code==="delivery_review"){wait(false);say("We can’t confirm delivery to this address. Check your address or contact Shop. Your bag is saved.");return;}
          if(response.status===409){wait(false);say("Your selection needs review. Refresh the bag to check current prices and availability.");return;}
          if(!response.ok||!result.checkoutUrl||new URL(result.checkoutUrl).origin!=="https://checkout.stripe.com")throw Error();
          location.assign(result.checkoutUrl);
        }catch{wait(false);say("Checkout unavailable. Review your bag and try again.");}
      }}>
      <h2>Subtotal {money(total,lines[0].v!.currency)}</h2><p>Price and availability are checked again at checkout.</p>
      {["email","name","line1","line2","city","state","postal_code","country"].map((key,i)=><label key={key}>{["Email","Full name","Delivery address","Apartment (optional)","City",us?"State":"State or region (optional)",cj?"Postal code":"Postal code (optional)","Country code (two letters)"][i]}
      <input name={key} type={i===0?"email":"text"} autoComplete={["email","name","address-line1","address-line2","address-level2","address-level1","postal-code","country"][i]} maxLength={[254,120,200,200,120,120,32,2][i]} onChange={key==="country"?e=>setDestination(e.target.value.trim().toUpperCase()):undefined}
        pattern={i===7?"[A-Za-z]{2}":us&&key==="postal_code"?"[0-9]{5}(-[0-9]{4})?":undefined}
        title={us&&key==="postal_code"?"Enter a five-digit ZIP or ZIP+4":undefined}
        required={key==="state"?us:key==="postal_code"?cj:key!=="line2"}/></label>)}
      <button className="action" disabled={busy}>{busy?"Opening checkout…":"Continue to secure checkout"}</button>
      {message&&!message.startsWith("Checkout cancelled")&&<p role="alert">{message} <button type="button" onClick={()=>location.reload()}>Refresh bag</button></p>}</form>}</div>}
    <Link to="/products">Continue shopping</Link></section>;
}
