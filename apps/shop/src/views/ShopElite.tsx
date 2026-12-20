"use client";

/* Product media URLs are governed catalog data and are intentionally not given a wildcard Next Image allowlist. */
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import { ShopLink as Link } from "../lib/navigation";
import { departments, departmentLabel, matchesDepartment, normalizeDepartment } from "../lib/departments";
import { supabase } from "../lib/supabase";
import { addToCart } from "../lib/cart";
import "../shop-elite-experience.css";
import "../shop-navigation.css";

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

function useCatalog() {
  const [rows, setRows] = useState<CatalogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      if (!supabase) { setError(true); setLoading(false); return; }
      const { data, error: queryError } = await supabase.from("commerce_catalog").select("*").order("slug").order("sort_order");
      if (!active) return;
      setError(Boolean(queryError));
      setRows((data || []) as CatalogRow[]);
      setLoading(false);
    })();
    return () => { active = false; };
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

function Media({ product, className = "" }: { product: Product; className?: string }) {
  const image = product.media[0];
  return <div className={`qs-elite-media ${className}`}>
    {image?.asset_url ? <img src={image.asset_url} alt={image.alt_text || product.name} loading="lazy" /> : <div className="qs-elite-media-pending" aria-label="Verified product media not available">Product image unavailable</div>}
  </div>;
}

function ProductCard({ product }: { product: Product }) {
  const variant = product.variants[0];
  return <Link className="qs-elite-card" to={`/product/${product.slug}`}>
    <Media product={product} />
    <div className="qs-elite-card-meta"><span>{departmentLabel(product.collection).toUpperCase()}</span><strong>{product.name}</strong><p>{product.content_short_description || product.description || "View product details."}</p>{variant?.price_amount != null ? <b>{money(variant.price_amount, variant.currency)}</b> : <span>Price unavailable</span>}</div>
  </Link>;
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
  const { products, loading, error } = useCatalog();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("curated");
  const [currency, setCurrency] = useState("");
  const department = departments.find(d => d.id === normalizeDepartment(collection ?? ""));
  const departmentProducts = useMemo(() => products.filter(p => matchesDepartment(p.collection, collection)), [products, collection]);
  const currencies = [...new Set(departmentProducts.flatMap(p => p.variants[0]?.price_amount != null ? [p.variants[0].currency] : []))].sort();
  const filtered = useMemo(() => {
    const list = departmentProducts.filter(p => (!currency || p.variants[0]?.currency === currency) && `${p.name} ${p.content_short_description || ""} ${p.description || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
    if (sort === "name") return [...list].sort((a,b) => a.name.localeCompare(b.name));
    // Never put amounts denominated in different currencies in a misleading price order.
    if (sort === "price-low" || sort === "price-high") return [...list].sort((a,b) => {
      const av = a.variants[0], bv = b.variants[0];
      if (av?.currency !== bv?.currency) return (av?.currency || "").localeCompare(bv?.currency || "");
      if (av?.price_amount == null) return bv?.price_amount == null ? 0 : 1;
      if (bv?.price_amount == null) return -1;
      return sort === "price-low" ? av.price_amount - bv.price_amount : bv.price_amount - av.price_amount;
    });
    return list;
  }, [departmentProducts, query, sort, currency]);
  return <div className="qs-elite-page qs2-collection">
    <ShopTrail current={department?.label || "All products"}/>
    <section className={`qs2-collection-intro ${department ? "qs2-collection-intro--photo" : ""}`}><div><h1>{department?.label || "All products"}</h1><p>{department?.description || "Find considered essentials across all five departments."}</p></div>{department && <EditorialImage world={department.id}/>}</section>
    <DepartmentLinks/>
    <div className="qs2-toolbar"><label>Search products<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the collection" /></label><label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}><option value="curated">Collection order</option><option value="name">Name A–Z</option><option value="price-low">Price: low to high (by currency)</option><option value="price-high">Price: high to low (by currency)</option></select></label>{currencies.length > 1 && <label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value)}><option value="">All currencies</option>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>}<span role="status">{loading ? "Loading…" : error ? "Unavailable" : `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`}</span></div>
    {error ? <Empty title="The catalog is temporarily unavailable." body="Please check again shortly." /> : loading ? <Empty title="Loading products…" body="Checking the current collection." /> : filtered.length ? <div className="qs-elite-grid">{filtered.map(p => <ProductCard key={p.id} product={p}/>)}</div> : <Empty title={query.trim() || currency ? "No matching products." : "No published products yet."} body={query.trim() || currency ? "Try another search or change your filters." : "Products will appear here when they are approved for publication."} />}
    {(query || currency) && <button className="qs2-clear" type="button" onClick={()=>{setQuery("");setCurrency("");}}>Clear filters</button>}
    <div className="qs2-related"><Link to="/compare">Compare products →</Link><Link to="/standard">How products are selected →</Link></div>
  </div>;
}

export function ShopEliteSearch() {
  const [query, setQuery] = useState("");
  const { products, loading, error } = useCatalog();
  const results = useMemo(() => products.filter(p => `${p.name} ${departmentLabel(p.collection)} ${p.content_short_description || ""} ${p.description || ""}`.toLowerCase().includes(query.trim().toLowerCase())), [products, query]);
  return <div className="qs-elite-page qs2-search"><ShopTrail current="Search"/><section className="qs2-collection-intro"><div><h1>Find your essentials.</h1><p>Search published products or explore by department.</p></div></section><div className="qs2-search-box"><label htmlFor="shop-search">Search Quincestone Shop</label><div><input id="shop-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products…" />{query && <button type="button" onClick={()=>setQuery("")}>Clear</button>}</div></div>
  {query.trim() ? (error ? <Empty title="Search is temporarily unavailable." body="Please check again shortly."/> : loading ? <Empty title="Searching…" body="Checking the published collection."/> : <><p role="status">{results.length} {results.length === 1 ? "result" : "results"}</p>{results.length ? <div className="qs-elite-grid">{results.map(p=><ProductCard key={p.id} product={p}/>)}</div> : <Empty title="No matching products." body="Try a different search or browse a department."/>}</>) : <DepartmentLinks/>}</div>;
}

export function ShopEliteProduct({ slug }: { slug: string }) {
  const { products, loading, error } = useCatalog();
  const product = products.find((p) => p.slug === slug);
  const [active, setActive] = useState(0);
  const [variantId, setVariantId] = useState("");
  const [bagMessage, setBagMessage] = useState("");
  if (loading) return <div className="qs-elite-page"><ShopTrail current="Product"/><h1>Loading product…</h1><p role="status">Checking the published catalog.</p></div>;
  if (error && !product) return <div className="qs-elite-page"><ShopTrail current="Product"/><h1>The catalog is unavailable.</h1><p>This product is not published or cannot currently be verified.</p><Link className="button" to="/products">Return to products</Link></div>;
  if (!product) return <div className="qs-elite-page"><ShopTrail current="Product"/><h1>This product is not published.</h1><p>Browse the currently available collection.</p><Link className="button" to="/products">Return to products</Link></div>;
  const variant = product.variants.find((item) => item.variant_id === variantId) || product.variants[0];
  const image = product.media[active] || product.media[0];
  const benefits = blocks(product.benefit_blocks);
  const features = blocks(product.feature_blocks);
  const specs = blocks(product.specs);
  const included = blocks(product.included_items);
  return <div className="qs-elite-page qs-elite-product"><ShopTrail current={product.name}/><div className="qs-elite-product-hero"><div className="qs-elite-gallery"><div className="qs-elite-gallery-stage">{image?.asset_url ? <img src={image.asset_url} alt={image.alt_text || product.name} /> : <div className="qs-elite-media-pending">Product image unavailable</div>}</div>{product.media.length > 1 && <div className="qs-elite-thumbs">{product.media.map((m, i) => <button key={m.media_id} type="button" aria-label={`View image ${i + 1}`} aria-pressed={active === i} onClick={() => setActive(i)}><img src={m.asset_url || ""} alt="" /></button>)}</div>}</div><aside className="qs-elite-purchase"><p className="eyebrow">{product.content_eyebrow || departmentLabel(product.collection).toUpperCase()}</p><h1>{product.content_headline || product.name}</h1><p>{product.content_subheadline || product.content_short_description || product.description}</p>{variant?.price_amount != null ? <strong className="qs-elite-price">{money(variant.price_amount, variant.currency)}</strong> : <span>Price unavailable</span>}{product.variants.length > 1 && <label className="qs-elite-variant"><span>Variant</span><select value={variant?.variant_id || ""} onChange={(event) => {setVariantId(event.target.value);setBagMessage("");}}>{product.variants.map((item) => <option key={item.variant_id} value={item.variant_id}>{Object.values(item.option_values || {}).filter(Boolean).join(" / ") || item.sku}</option>)}</select></label>}<div className="qs-elite-availability"><strong>{variant?.price_amount != null && variant.price_amount > 0 ? "Review delivery and availability at checkout." : "Not available for purchase"}</strong><small>Final price and availability are checked before payment.</small></div><button className="button" type="button" disabled={!variant || variant.price_amount == null || variant.price_amount <= 0} onClick={() => { if (variant && variant.price_amount != null && variant.price_amount > 0) setBagMessage(addToCart(variant.variant_id)); }}>{variant?.price_amount == null || variant.price_amount <= 0 ? "Purchase unavailable" : "Add to bag"}</button><p className="qs2-bag-feedback" role="status">{bagMessage}</p><Link className="text-link" to="/bag">View bag →</Link><div className="qs2-purchase-links"><Link to="/shipping">Delivery information</Link><Link to="/returns">Returns</Link><Link to="/compare">Compare products</Link></div></aside></div><section className="qs-elite-standard"><div><p className="eyebrow">THE QUINCESTONE STANDARD</p><h2>Why Quincestone chose this.</h2><p>The product is visible because the Commerce OS authorized publication. The public record below distinguishes disclosed evidence from internal controls.</p></div><div>{standards.map(([name, body]) => <details key={name}><summary><span>{name}</span><b>Publication gate</b></summary><p>{body} Supporting supplier identities, private economics and restricted evidence remain behind the operating boundary.</p></details>)}</div></section><section className="qs-elite-two-col"><article><p className="eyebrow">WHAT WE LIKE</p><h2>Evidence-backed strengths.</h2>{benefits.length ? <ul>{benefits.map((x,i)=><li key={i}>{value(x.title) || value(x.text) || value(x.description)}</li>)}</ul> : <p>Published product content does not currently include additional strengths.</p>}</article><article><p className="eyebrow">WHAT THE PUBLIC RECORD SUPPORTS</p><h2>Structured product detail.</h2>{features.length ? <ul>{features.map((x,i)=><li key={i}>{value(x.title)}{value(x.text) ? ` — ${value(x.text)}` : ""}</li>)}</ul> : <p>Additional product detail will appear only when it is present in the published record.</p>}</article></section>{(specs.length || included.length) ? <section className="qs-elite-specs"><p className="eyebrow">DETAILS</p><div>{[...specs, ...included].map((x,i)=><div key={i}><span>{value(x.title) || value(x.name) || `Detail ${i + 1}`}</span><strong>{value(x.value) || value(x.text) || value(x.description)}</strong></div>)}</div></section> : null}{blocks(product.usage_steps).length > 0 && <section className="qs-elite-specs"><h2>How to use</h2><ol>{blocks(product.usage_steps).map((x,i)=><li key={i}>{value(x.title)} {value(x.text) || value(x.description)}</li>)}</ol></section>}{blocks(product.faq).length > 0 && <section className="qs-elite-specs"><h2>Questions & answers</h2>{blocks(product.faq).map((x,i)=><details key={i}><summary>{value(x.question) || value(x.title)}</summary><p>{value(x.answer) || value(x.text)}</p></details>)}</section>}<section className="qs-elite-product-note"><p className="eyebrow">WHAT YOU SHOULD KNOW</p><p>{product.content_story || "Product context is presented from the published record. Unsupported claims are deliberately omitted."}</p></section></div>;
}

export function ShopEliteStandard() { return <div className="qs-elite-page"><ShopTrail current="Our standard"/><section className="qs2-collection-intro"><div><h1>Considered at every step.</h1><p>How Quincestone evaluates products before they are published.</p></div></section><section className="qs-elite-standard-page">{standards.map(([title, body]) => <article key={title}><h2>{title}</h2><p>{body}</p></article>)}</section><Link className="button" to="/products">Explore products →</Link></div>; }

export function ShopEliteFieldNotes() { return <div className="qs-elite-page"><ShopTrail current="Field notes"/><section className="qs2-collection-intro"><div><h1>Field notes.</h1><p>Practical guidance for choosing useful essentials.</p></div></section><Empty title="No published field notes yet." body="Research and guides will appear here when ready."/><DepartmentLinks/></div>; }

const comparisonLabels = ["Purpose", "Materials", "Dimensions", "Weight", "Compatibility", "Warranty"];
function comparisonValue(p: Product, label: string) {
  if (label === "Department") return departmentLabel(p.collection);
  if (label === "Price") { const v=p.variants[0]; return v?.price_amount != null ? money(v.price_amount,v.currency) : "Not available"; }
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
