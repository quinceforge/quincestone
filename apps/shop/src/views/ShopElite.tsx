"use client";

/* Product media URLs are governed catalog data and are intentionally not given a wildcard Next Image allowlist. */
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { ShopLink as Link } from "../lib/navigation";
import { departments, departmentLabel, matchesDepartment, normalizeDepartment } from "../lib/departments";
import { useCatalog } from "../lib/use-catalog";
import { imageMedia, isPriced, money, priceGroups, priceLabel, searchScore, variantLabel, type Json, type Product } from "../lib/catalog";
import { addToCart, MAX_CART_QUANTITY } from "../lib/cart";
import "../shop-elite-experience.css";
import "../shop-navigation.css";

const worlds = departments;
function EditorialImage({ world, className = "" }: { world: string; className?: string }) {
  return <div role="presentation" aria-hidden="true" className={`qs2-editorial qs2-editorial--${world} ${className}`} />;
}
function ShopTrail({ current }: { current: string }) {
  return <nav className="qs2-trail" aria-label="Breadcrumb"><Link to="/">Shop</Link><span aria-hidden="true">/</span><span aria-current="page">{current}</span></nav>;
}
function DepartmentLinks() {
  return <nav className="qs2-department-links" aria-label="Browse departments"><Link to="/products">All products</Link>{worlds.map(d => <Link key={d.id} to={`/${d.id}`}>{d.label}</Link>)}</nav>;
}
const standards = [
  ["Demand", "A real customer problem comes first."],
  ["Quality", "Samples and specifications must stand up."],
  ["Utility", "The product must genuinely help."],
  ["Economics", "True variable cost must support the admission gate."],
  ["Reliability", "Fulfillment and support must be verifiable."],
  ["Experience", "The customer outcome remains part of the product."],
] as const;

function value(v: unknown) { return typeof v === "string" ? v : ""; }
function blocks(v: Json[] | null) { return Array.isArray(v) ? v : []; }

function MediaImage({src,alt,loading="lazy"}:{src:string;alt:string;loading?:"lazy"|"eager"}) {
  const [failed,setFailed]=useState(false);
  return failed?<div className="qs-elite-media-pending">Product image unavailable</div>:<img src={src} alt={alt} loading={loading} onError={()=>setFailed(true)}/>;
}
function Media({ product, className = "" }: { product: Product; className?: string }) {
  const image = imageMedia(product)[0];
  return <div className={`qs-elite-media ${className}`}>
    {image?.asset_url ? <MediaImage key={image.asset_url} src={image.asset_url} alt={image.alt_text || product.name}/> : <div className="qs-elite-media-pending">Product image unavailable</div>}
  </div>;
}
function ProductCard({ product,currency }: { product: Product;currency?:string }) {
  return <Link className="qs-elite-card" to={`/product/${product.slug}`}>
    <Media product={product} />
    <div className="qs-elite-card-meta"><span>{departmentLabel(product.collection)}</span><strong>{product.name}</strong><p>{product.content_short_description || product.description || "View product details."}</p><b>{priceLabel(product,currency)}</b>{product.variants.length>1&&<small>{product.variants.length} options</small>}</div>
  </Link>;
}
const PAGE_SIZE=12;
function Listing({products,currency}:{products:Product[];currency?:string}) {
  const [limit,setLimit]=useState(PAGE_SIZE);
  return <><div className="qs-elite-grid">{products.slice(0,limit).map(p=><ProductCard key={p.id} product={p} currency={currency}/>)}</div>{products.length>limit&&<div className="qs3-more-results"><span>Showing {Math.min(limit,products.length)} of {products.length}</span><button className="qs2-clear" type="button" onClick={()=>setLimit(v=>v+PAGE_SIZE)}>Show more products</button></div>}</>;
}
export function ShopEliteHome() {
  const { products, loading, error } = useCatalog();
  return <div className="qs-elite-page qs2-home">
    <section className="qs2-hero">
      <div className="qs2-hero-copy"><h1>Life, well equipped.</h1><p>Discover considered essentials for the road, home, your companions, travel and work.</p><div className="qs2-actions"><Link className="button" to="/products">Explore products <span aria-hidden="true">→</span></Link><Link className="text-link" to="/standard">Our selection standard</Link></div></div>
      <div className="qs2-hero-photo" aria-hidden="true" />
    </section>
    <section className="qs2-section" aria-labelledby="departments-heading">
      <div className="qs2-section-head"><h2 id="departments-heading">Shop by department</h2><Link className="text-link" to="/products">View all products →</Link></div>
      <div className="qs2-department-grid">{worlds.map(d => <Link className="qs2-department-card" key={d.id} to={`/${d.id}`}><EditorialImage world={d.id}/><div><h3>{d.label}</h3><span aria-hidden="true">↗</span></div><p>{d.headline}</p></Link>)}</div>
      <p className="qs2-editorial-caption">Department photography is illustrative; individual listings show published product media.</p>
    </section>
    <section className="qs2-section qs2-live-catalog"><div className="qs2-section-head"><h2>Explore the collection</h2><Link className="text-link" to="/products">Browse all →</Link></div>
      {error ? <Empty title="The catalog is temporarily unavailable." body="Please check again shortly." /> : loading ? <Empty title="Loading products…" body="Checking the current collection." /> : products.length ? <div className="qs-elite-grid">{products.slice(0, 8).map(product => <ProductCard key={product.id} product={product} />)}</div> : <Empty title="No published products yet." body="The first collection is being prepared. Explore departments in the meantime." />}
    </section>
    <section className="qs2-selection"><div><h2>Chosen with care.</h2><p>Useful products, considered against quality, practical performance and reliable fulfillment before publication.</p><Link className="button" to="/standard">How we choose</Link></div><div className="qs2-values">{[["Useful by design","What it solves comes first."],["Clear product details","Know what you are choosing."],["An accountable purchase","Review delivery and return terms before ordering."]].map(([title,copy])=><article key={title}><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
    <section className="qs2-section qs2-more"><article aria-labelledby="ready-lab-heading"><h2 id="ready-lab-heading">Understand the system before personalizing it.</h2><p>Recommendations, readiness scoring and lifecycle reminders are not active yet.</p><Link className="text-link" to="/field-notes">Field notes →</Link></article><article aria-labelledby="business-entry-heading"><h2 id="business-entry-heading">Standardize the requirement before ordering at scale.</h2><p>Business enquiries begin with your requirements and human review. This does not imply bulk availability or fleet-ordering capability.</p><a className="text-link" href="https://www.quincestone.com/contact">Discuss a business requirement →</a></article></section>
  </div>;
}

function Empty({ title, body }: { title: string; body: string }) { return <div className="qs-elite-empty" role="status"><h3>{title}</h3><p>{body}</p></div>; }

export function ShopEliteCollection({ collection }: { collection?: string }) {
  const { products, loading, error,retry } = useCatalog();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("curated");
  const [currency, setCurrency] = useState("");
  const department = departments.find(d => d.id === normalizeDepartment(collection ?? ""));
  const departmentProducts = useMemo(() => products.filter(p => matchesDepartment(p.collection, collection)), [products, collection]);
  const currencies=[...new Set(departmentProducts.flatMap(p=>priceGroups(p).map(g=>g.currency)))].sort();
  const priceCurrency=currency || (currencies.length===1?currencies[0]:"");
  const filtered=useMemo(()=>{
    const list=departmentProducts.filter(p=>(!currency||priceGroups(p,currency).length>0)&&searchScore(p,query)>0);
    if(sort==="name")return [...list].sort((a,b)=>a.name.localeCompare(b.name));
    if((sort==="price-low"||sort==="price-high")&&priceCurrency)return [...list].sort((a,b)=>{
      const av=priceGroups(a,priceCurrency)[0]?.min,bv=priceGroups(b,priceCurrency)[0]?.min;
      if(av===undefined)return bv===undefined?0:1;if(bv===undefined)return -1;
      return sort==="price-low"?av-bv:bv-av;
    });
    return query.trim()?[...list].sort((a,b)=>searchScore(b,query)-searchScore(a,query)):list;
  },[departmentProducts,query,sort,currency,priceCurrency]);
  return <div className="qs-elite-page qs2-collection">
    <ShopTrail current={department?.label || "All products"}/>
    <section className={`qs2-collection-intro ${department ? "qs2-collection-intro--photo" : ""}`}><div><h1>{department?.label || "All products"}</h1><p>{department?.description || "Find considered essentials across all five departments."}</p></div>{department && <EditorialImage world={department.id}/>}</section>
    <DepartmentLinks/>
    <div className="qs2-toolbar"><label>Search products<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products and options" /></label>{currencies.length>1&&<label>Currency<select value={currency} onChange={e=>{setCurrency(e.target.value);setSort("curated");}}><option value="">All currencies</option>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>}<label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="curated">{query.trim()?"Relevance":"Collection order"}</option><option value="name">Name A–Z</option><option value="price-low" disabled={!priceCurrency}>Price: low to high</option><option value="price-high" disabled={!priceCurrency}>Price: high to low</option></select></label><span role="status">{loading?"Loading…":error?"Unavailable":`${filtered.length} ${filtered.length===1?"product":"products"}`}</span></div>
    {currencies.length>1&&!currency&&<p className="qs3-filter-help">Choose a currency to sort by price. Amounts are never converted.</p>}
    {(query||currency||sort!=="curated")&&<button className="qs2-clear qs3-clear" type="button" onClick={()=>{setQuery("");setCurrency("");setSort("curated");}}>Clear filters</button>}
    {error?<><Empty title="The catalog is temporarily unavailable." body="Please try again."/><button className="qs2-clear" type="button" onClick={retry}>Retry catalog</button></>:loading?<Empty title="Loading products…" body="Checking the current collection."/>:filtered.length?<Listing key={JSON.stringify([query,sort,currency,collection])} products={filtered} currency={currency}/>:<Empty title={query.trim()||currency?"No matching products.":"No published products yet."} body={query.trim()||currency?"Try another search or change your filters.":"Products will appear here when they are approved for publication."}/>}
    <div className="qs2-related"><Link to="/compare">Compare products →</Link><Link to="/standard">How products are selected →</Link></div>
  </div>;
}
export function ShopEliteSearch() {
  const [query,setQuery]=useState("");
  const {products,loading,error,retry}=useCatalog();
  const results=useMemo(()=>products.filter(p=>searchScore(p,query)>0).sort((a,b)=>searchScore(b,query)-searchScore(a,query)),[products,query]);
  return <div className="qs-elite-page qs2-search"><ShopTrail current="Search"/><section className="qs2-collection-intro"><div><h1>Find your essentials.</h1><p>Search published products, variants or explore by department.</p></div></section><div className="qs2-search-box"><label htmlFor="shop-search">Search Quincestone Shop</label><div><input id="shop-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products…" />{query&&<button type="button" onClick={()=>setQuery("")}>Clear</button>}</div></div>
    {query.trim()?(error?<><Empty title="Search is temporarily unavailable." body="Please try again."/><button className="qs2-clear" type="button" onClick={retry}>Retry catalog</button></>:loading?<Empty title="Searching…" body="Checking the published collection."/>:<><p role="status">{results.length} {results.length===1?"result":"results"}</p>{results.length?<Listing key={query} products={results}/>:<Empty title="No matching products." body="Try a different search or browse a department."/>}</>):<DepartmentLinks/>}</div>;
}
export function ShopEliteProduct({slug}:{slug:string}) {
  const {products,loading,error,retry}=useCatalog();
  const product=products.find(p=>p.slug===slug);
  if(loading)return <div className="qs-elite-page"><ShopTrail current="Product"/><h1>Loading product…</h1><p role="status">Checking the published catalog.</p></div>;
  if(error)return <div className="qs-elite-page"><ShopTrail current="Product"/><h1>The catalog is unavailable.</h1><p>This product is not published or cannot currently be verified.</p><button className="qs2-clear" type="button" onClick={retry}>Retry catalog</button><Link className="text-link" to="/products">Return to products</Link></div>;
  if(!product)return <div className="qs-elite-page"><ShopTrail current="Product"/><h1>This product is not published.</h1><p>Browse the currently available collection.</p><Link className="button" to="/products">Return to products</Link></div>;
  return <ProductDetail key={product.id} product={product} related={products.filter(p=>p.id!==product.id&&normalizeDepartment(p.collection)===normalizeDepartment(product.collection)).slice(0,4)}/>;
}
function ProductDetail({product,related}:{product:Product;related:Product[]}) {
  const [active,setActive]=useState(0);
  const [variantId,setVariantId]=useState(product.variants.length===1?product.variants[0].variant_id:"");
  const [quantity,setQuantity]=useState(1);
  const [bagMessage,setBagMessage]=useState("");
  const variant=product.variants.find(v=>v.variant_id===variantId);
  const media=imageMedia(product),image=media[active]||media[0];
  const benefits=blocks(product.benefit_blocks),features=blocks(product.feature_blocks),specs=blocks(product.specs),included=blocks(product.included_items),usage=blocks(product.usage_steps),faq=blocks(product.faq);
  return <div className="qs-elite-page qs-elite-product"><ShopTrail current={product.name}/>
    <div className="qs-elite-product-hero"><div className="qs-elite-gallery"><div className="qs-elite-gallery-stage">{image?.asset_url?<MediaImage key={image.asset_url} src={image.asset_url} alt={image.alt_text||product.name} loading="eager"/>:<div className="qs-elite-media-pending">Product image unavailable</div>}</div>{media.length>1&&<><div className="qs3-gallery-controls"><button type="button" aria-label="Previous image" onClick={()=>setActive((active+media.length-1)%media.length)}>←</button><span role="status">{active+1} of {media.length}</span><button type="button" aria-label="Next image" onClick={()=>setActive((active+1)%media.length)}>→</button></div><div className="qs-elite-thumbs">{media.map((m,i)=><button key={m.media_id} type="button" aria-label={`View image ${i+1}`} aria-pressed={active===i} onClick={()=>setActive(i)}><MediaImage key={m.asset_url} src={m.asset_url!} alt=""/></button>)}</div></>}</div>
    <aside className="qs-elite-purchase"><p className="eyebrow">{departmentLabel(product.collection)}</p><h1>{product.name}</h1>{product.content_headline&&product.content_headline!==product.name&&<p className="qs3-product-headline">{product.content_headline}</p>}<p>{product.content_subheadline||product.content_short_description||product.description}</p><strong className="qs-elite-price">{variant?(isPriced(variant)?money(variant.price_amount,variant.currency):"Price unavailable"):priceLabel(product)}</strong>
    {product.variants.length>1&&<fieldset className="qs3-variants"><legend>Choose an option</legend>{product.variants.map(v=><label key={v.variant_id} data-selected={variantId===v.variant_id}><input type="radio" name="product-variant" value={v.variant_id} checked={variantId===v.variant_id} onChange={()=>{setVariantId(v.variant_id);setQuantity(1);setBagMessage("");}}/><span>{variantLabel(v)}</span><strong>{isPriced(v)?money(v.price_amount,v.currency):"Price unavailable"}</strong></label>)}</fieldset>}
    <label className="qs3-quantity">Quantity<select value={quantity} onChange={e=>{setQuantity(Number(e.target.value));setBagMessage("");}}>{Array.from({length:MAX_CART_QUANTITY},(_,i)=>i+1).map(n=><option key={n}>{n}</option>)}</select></label>
    <div className="qs-elite-availability"><strong>{!variant?"Choose an option to continue.":isPriced(variant)?"Review delivery and availability at checkout.":"Not available for purchase"}</strong><small>Final price and availability are checked before payment.</small></div>
    <button className="button" type="button" disabled={!isPriced(variant)} onClick={()=>{if(isPriced(variant))setBagMessage(addToCart(variant.variant_id,quantity));}}>{!variant?"Choose an option":isPriced(variant)?"Add to bag":"Purchase unavailable"}</button><p className="qs2-bag-feedback" role="status">{bagMessage}</p><Link className="text-link" to="/bag">View bag →</Link>
    <div className="qs2-purchase-links"><Link to="/shipping">Delivery information</Link><Link to="/returns">Returns</Link><Link to="/compare">Compare products</Link></div></aside></div>
    {product.content_story&&<section className="qs3-detail-section"><h2>About this product</h2><p>{product.content_story}</p></section>}
    {(benefits.length>0||features.length>0)&&<section className="qs3-detail-section"><h2>Details and features</h2><div className="qs3-feature-grid">{[...benefits,...features].map((x,i)=><article key={i}>{value(x.title)&&<h3>{value(x.title)}</h3>}<p>{value(x.text)||value(x.description)}</p></article>)}</div></section>}
    {specs.length>0&&<section className="qs3-detail-section"><h2>Specifications</h2><dl className="qs3-specs">{specs.map((x,i)=><div key={i}><dt>{value(x.label)||value(x.title)||value(x.name)||"Specification"}</dt><dd>{value(x.value)||value(x.text)||value(x.description)||"Not provided"}</dd></div>)}</dl></section>}
    {included.length>0&&<section className="qs3-detail-section"><h2>What&apos;s included</h2><ul>{included.map((x,i)=><li key={i}>{value(x.name)||value(x.title)||value(x.text)||value(x.description)||"Item details unavailable"}</li>)}</ul></section>}
    {usage.length>0&&<section className="qs3-detail-section"><h2>How to use</h2><ol>{usage.map((x,i)=><li key={i}>{value(x.title)} {value(x.text)||value(x.description)}</li>)}</ol></section>}
    {faq.length>0&&<section className="qs3-detail-section"><h2>Questions & answers</h2>{faq.map((x,i)=><details key={i}><summary>{value(x.question)||value(x.title)||"Product question"}</summary><p>{value(x.answer)||value(x.text)||"Not provided"}</p></details>)}</section>}
    <section className="qs3-detail-section qs3-selection-note"><h2>Selected by Quincestone.</h2><p>Products are listed only after approved publication. Review our selection standard for how products are evaluated.</p><Link className="text-link" to="/standard">Our selection standard →</Link></section>
    {related.length>0&&<section className="qs3-detail-section"><h2>More from {departmentLabel(product.collection)}</h2><div className="qs-elite-grid">{related.map(p=><ProductCard key={p.id} product={p}/>)}</div></section>}
  </div>;
}
export function ShopEliteStandard() { return <div className="qs-elite-page"><ShopTrail current="Our standard"/><section className="qs2-collection-intro"><div><h1>Considered at every step.</h1><p>How Quincestone evaluates products before they are published.</p></div></section><section className="qs-elite-standard-page">{standards.map(([title, body]) => <article key={title}><h2>{title}</h2><p>{body}</p></article>)}</section><Link className="button" to="/products">Explore products →</Link></div>; }

export function ShopEliteFieldNotes() { return <div className="qs-elite-page"><ShopTrail current="Field notes"/><section className="qs2-collection-intro"><div><h1>Field notes.</h1><p>Practical guidance for choosing useful essentials.</p></div></section><Empty title="No published field notes yet." body="Research and guides will appear here when ready."/><DepartmentLinks/></div>; }

const comparisonLabels = ["Purpose", "Materials", "Dimensions", "Weight", "Compatibility", "Warranty"];
function comparisonValue(p: Product, label: string) {
  if (label === "Department") return departmentLabel(p.collection);
  if (label === "Price") return priceLabel(p);
  const entry = blocks(p.specs).find(x => (value(x.label) || value(x.title) || value(x.name)).toLowerCase() === label.toLowerCase());
  return entry ? value(entry.value) || value(entry.text) || value(entry.description) || "Not provided" : "Not provided";
}
export function ShopEliteCompare() {
  const { products, error, loading } = useCatalog();
  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (id: string) => setSelected(current => current.includes(id) ? current.filter(x=>x!==id) : current.length < 4 ? [...current,id] : current);
  const compared=products.filter(p=>selected.includes(p.id));
  return <div className="qs-elite-page qs2-compare"><ShopTrail current="Compare"/><section className="qs2-collection-intro"><div><h1>Compare products.</h1><p>Choose up to four products and compare their published specifications.</p></div></section>
  {error ? <Empty title="The catalog is unavailable." body="Please check again shortly."/> : loading ? <Empty title="Loading products…" body="Checking the current collection."/> : !products.length ? <Empty title="No published products to compare yet." body="Explore the departments while the collection is being prepared."/> : <><p role="status">{selected.length} of 4 selected</p><div className="qs-elite-compare-picker">{products.map(p=><label key={p.id}><input type="checkbox" checked={selected.includes(p.id)} disabled={selected.length>=4&&!selected.includes(p.id)} onChange={()=>toggle(p.id)}/>{p.name}</label>)}</div></>}
  {compared.length > 0 && <div className="qs-elite-compare-table" tabIndex={0} aria-label="Product comparison, scroll horizontally"><table><thead><tr><th scope="col">Attribute</th>{compared.map(p=><th scope="col" key={p.id}><Link to={`/product/${p.slug}`}>{p.name}</Link></th>)}</tr></thead><tbody>{["Department","Price",...comparisonLabels].map(label=><tr key={label}><th scope="row">{label}</th>{compared.map(p=><td key={p.id}>{comparisonValue(p,label)}</td>)}</tr>)}</tbody></table></div>}<DepartmentLinks/></div>;
}
