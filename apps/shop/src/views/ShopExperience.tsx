"use client";

/* Product media URLs are governed catalog data and are intentionally not given a wildcard Next Image allowlist. */
/* eslint-disable @next/next/no-img-element */
import { departmentLabel, matchesDepartment, normalizeDepartment } from "../lib/departments";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ShopLink as Link, useShopParams as useParams } from "../lib/navigation";
import { supabase } from "../lib/supabase";
import { readCart, writeCart, MAX_CART_QUANTITY, type CartItem } from "../lib/cart";

type Json = Record<string, unknown>;
type CatalogRow = {
  id: string; slug: string; name: string; description: string | null; collection: string;
  content_eyebrow: string | null; content_headline: string | null; content_subheadline: string | null;
  content_short_description: string | null; content_story: string | null;
  benefit_blocks: Json[] | null; feature_blocks: Json[] | null; specs: Json[] | null; included_items: Json[] | null;
  usage_steps: Json[] | null; faq: Json[] | null; content_shipping: Json | null; content_returns_policy: Json | null;
  content_seo_title: string | null; content_seo_description: string | null;
  variant_id: string; sku: string; option_values: Record<string, string>; price_amount: number | null;
  compare_at_amount: number | null; currency: string; weight_grams: number | null; dimensions: Json | null;
  media_id: string | null; asset_url: string | null; media_type: string | null; alt_text: string | null; sort_order: number | null;
  source: string | null; verification_status: string | null; publication_status: string | null;
  aspect_ratio: number | null; width: number | null; height: number | null;
};
type Product = Omit<CatalogRow, "variant_id" | "sku" | "option_values" | "price_amount" | "compare_at_amount" | "currency" | "weight_grams" | "dimensions" | "media_id" | "asset_url" | "media_type" | "alt_text" | "sort_order" | "source" | "verification_status" | "publication_status" | "aspect_ratio" | "width" | "height"> & { variants: CatalogRow[]; media: CatalogRow[] };

const standards = [
  ["01", "Demand", "We begin with a real customer problem, not a random catalog."],
  ["02", "Quality", "Samples and specifications earn the right to move forward."],
  ["03", "Utility", "Products must solve something clearly and usefully."],
  ["04", "Economics", "Price and landed economics are verified before launch."],
  ["05", "Reliability", "Fulfillment, returns, media rights and support are part of the product."],
  ["06", "Experience", "The transaction is only complete when the customer outcome is understood."],
] as const;

function useCatalog() {
  const [rows, setRows] = useState<CatalogRow[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(false);
  useEffect(() => { let active = true; async function load() { if (!supabase) { setError(true); setLoading(false); return; } const { data, error: queryError } = await supabase.from("commerce_catalog").select("*").order("slug").order("sort_order"); if (!active) return; if (queryError) setError(true); else setRows((data || []) as CatalogRow[]); setLoading(false); } void load(); return () => { active = false; }; }, []);
  const products = useMemo(() => { const map = new Map<string, Product>(); for (const row of rows) { let product = map.get(row.id); if (!product) { product = { id: row.id, slug: row.slug, name: row.name, description: row.description, collection: row.collection, content_eyebrow: row.content_eyebrow, content_headline: row.content_headline, content_subheadline: row.content_subheadline, content_short_description: row.content_short_description, content_story: row.content_story, benefit_blocks: row.benefit_blocks, feature_blocks: row.feature_blocks, specs: row.specs, included_items: row.included_items, usage_steps: row.usage_steps, faq: row.faq, content_shipping: row.content_shipping, content_returns_policy: row.content_returns_policy, content_seo_title: row.content_seo_title, content_seo_description: row.content_seo_description, variants: [], media: [] }; map.set(row.id, product); } if (!product.variants.some((variant) => variant.variant_id === row.variant_id)) product.variants.push(row); if (row.media_id && !product.media.some((media) => media.media_id === row.media_id)) product.media.push(row); } return [...map.values()]; }, [rows]);
  return { products, loading, error };
}
function money(amount: number, currency: string) { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount / 100); }
function checkoutAttempt(email: string, items: CartItem[]) {
  const identity = JSON.stringify({ email: email.trim().toLowerCase(), items: [...items].sort((a, b) => a.variantId.localeCompare(b.variantId)) });
  try {
    const stored = JSON.parse(sessionStorage.getItem("qs-commerce-checkout-attempt") || "null") as { identity?: string; id?: string } | null;
    if (stored?.identity === identity && stored.id) return stored.id;
  } catch { /* A new bounded attempt is safer than accepting malformed browser storage. */ }
  const id = crypto.randomUUID();
  sessionStorage.setItem("qs-commerce-checkout-attempt", JSON.stringify({ identity, id }));
  return id;
}
function text(value: unknown) { return typeof value === "string" ? value : ""; }
function blocks(value: Json[] | null) { return Array.isArray(value) ? value : []; }

function CatalogCard({ product }: { product: Product }) { const variant = product.variants[0]; const image = product.media[0]; return <Link className="shop-product-card" to={`/product/${product.slug}`} aria-label={`View ${product.name}`}><div className="shop-product-media">{image?.asset_url ? <img src={image.asset_url} alt={image.alt_text || product.name} loading="lazy" /> : <span>MEDIA PENDING</span>}</div><div className="shop-product-meta"><span>{departmentLabel(product.collection).toUpperCase()}</span><strong>{product.name}</strong>{variant?.price_amount ? <b>{money(variant.price_amount, variant.currency)}</b> : <small>Price pending</small>}</div></Link>; }
function ProductJsonLd({ product, variant, image }: { product: Product; variant: CatalogRow; image?: CatalogRow }) { const payload = { "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.content_short_description || product.description || undefined, image: image?.asset_url ? [image.asset_url] : undefined, sku: variant.sku, brand: { "@type": "Brand", name: "Quincestone" }, offers: variant.price_amount ? { "@type": "Offer", priceCurrency: variant.currency, price: (variant.price_amount / 100).toFixed(2), url: `https://shop.quincestone.com/product/${product.slug}` } : undefined }; return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }} />; }

export function ShopExperience({ collection = "discover" }: { collection?: string }) { const { products, loading, error } = useCatalog(); const [query, setQuery] = useState(""); const filtered = useMemo(() => products.filter((product) => (collection === "discover" || matchesDepartment(product.collection,collection)) && product.name.toLowerCase().includes(query.trim().toLowerCase())), [collection, products, query]); const title = collection === "travel" ? "Travel, considered." : collection === "drive" ? "Drive, better." : normalizeDepartment(collection) === "pet" ? "For the ones beside you." : normalizeDepartment(collection) === "home" ? "Home, considered." : "Better things for how you move, live and explore."; return <section className="shop-page shop-commerce-page"><div className="shop-editorial-hero"><div><p className="eyebrow">QUINCESTONE / SHOP</p><h1>{title}</h1><p className="lede">Useful products selected through demand, quality, utility, economics and customer experience.</p></div><div className="shop-editorial-note"><span>THE STANDARD</span><strong>Products earn publication.</strong><p>No invented stock, reviews, discounts, delivery claims or supplier stories.</p></div></div><nav className="shop-collection-nav" aria-label="Shop collections"><Link className={collection === "discover" ? "active" : ""} to="/shop">Discover</Link><Link className={collection === "travel" ? "active" : ""} to="/travel">Travel</Link><Link className={collection === "drive" ? "active" : ""} to="/drive">Drive</Link><Link className={normalizeDepartment(collection) === "pet" ? "active" : ""} to="/pet">Pet</Link><Link className={normalizeDepartment(collection) === "home" ? "active" : ""} to="/home">Home</Link><Link className={collection === "work" ? "active" : ""} to="/work">Work</Link><span /><Link to="/bag">Bag</Link></nav><div className="shop-discovery-tools"><label id="shop-search" className="shop-search"><span className="sr-only">Search products</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search published products" autoComplete="off" /></label><div className="shop-tool-status" role="status">{loading ? "Checking verified catalog…" : `${filtered.length} published ${filtered.length === 1 ? "product" : "products"}`}</div></div>{error ? <section className="shop-empty"><div><p className="shop-kicker">CATALOG UNAVAILABLE</p><h2>The catalog could not be read.</h2><p>Quincestone is not substituting placeholder inventory for a failed commerce connection.</p></div></section> : filtered.length ? <section className="shop-product-grid" aria-label={`${title} products`}>{filtered.map((product) => <CatalogCard key={product.id} product={product} />)}</section> : <section className="shop-empty"><div className="shop-empty-mark"><img src="/favicon.svg" alt="" /></div><div><p className="shop-kicker">{loading ? "VERIFYING" : "CURATED RELEASES"}</p><h2>{loading ? "Preparing the storefront." : "New releases are being prepared."}</h2><p>{loading ? "We are checking the products currently ready for the Quincestone shop." : "Our next products are being carefully prepared for the shop. Check back soon for the first release."}</p></div></section>}<section className="shop-standards"><div className="shop-standards-intro"><p className="eyebrow">THE QUINCESTONE STANDARD</p><h2>Commerce should earn trust before asking for the transaction.</h2><p>Our internal product process is deliberately stricter than a storefront needs to look.</p></div><div className="shop-standards-grid">{standards.map(([n, titleText, body]) => <article key={n}><span>{n}</span><strong>{titleText}</strong><p>{body}</p></article>)}</div></section></section>; }

function Section({ eyebrow, title, children }: { eyebrow?: string; title: string; children: ReactNode }) { return <section className="qs-product-section"><div className="qs-product-section__heading">{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2></div><div className="qs-product-section__body">{children}</div></section>; }

export function ShopProduct() { const { slug } = useParams(); const { products, loading } = useCatalog(); const product = products.find((item) => item.slug === slug); const [variantId, setVariantId] = useState(""); const [activeMedia, setActiveMedia] = useState(0); const [added, setAdded] = useState(false); const variant = product?.variants.find((item) => item.variant_id === (variantId || product.variants[0]?.variant_id)); useEffect(() => { if (product?.content_seo_title) document.title = product.content_seo_title; if (product?.content_seo_description) { const node = document.querySelector<HTMLMetaElement>('meta[name="description"]'); if (node) node.content = product.content_seo_description; } }, [product]); if (loading) return <section className="shop-product-page"><p className="eyebrow">QUINCESTONE SHOP</p><h1>Checking product availability.</h1></section>; if (!product || !variant) return <section className="shop-product-page"><p className="eyebrow">404 / PRODUCT</p><h1>This product is not published.</h1><p className="lede">Quincestone does not expose internal sourcing candidates as public products.</p><Link className="button" to="/shop">Back to shop</Link></section>; const media = product.media; const image = media[activeMedia] || media[0]; const add = () => { const cart = readCart(); const existing = cart.find((item) => item.variantId === variant.variant_id); writeCart(existing ? cart.map((item) => item.variantId === variant.variant_id ? { ...item, quantity: item.quantity + 1 } : item) : [...cart, { variantId: variant.variant_id, quantity: 1 }]); setAdded(true); }; const benefits = blocks(product.benefit_blocks); const features = blocks(product.feature_blocks); const specs = blocks(product.specs); const included = blocks(product.included_items); const usage = blocks(product.usage_steps); const faq = blocks(product.faq); return <section className="qs-product-page"><ProductJsonLd product={product} variant={variant} image={image} /><div className="qs-product-hero"><div className="qs-product-gallery" aria-label="Product gallery"><div className="qs-product-gallery__stage">{image?.asset_url ? <img src={image.asset_url} alt={image.alt_text || product.name} /> : <div className="qs-product-media-pending">MEDIA PENDING VERIFICATION</div>}</div>{media.length > 1 && <div className="qs-product-gallery__thumbs" role="list" aria-label="Product images">{media.map((item, index) => <button key={item.media_id} type="button" aria-label={`View product image ${index + 1}`} aria-pressed={index === activeMedia} onClick={() => setActiveMedia(index)}><img src={item.asset_url || ""} alt="" /></button>)}</div>}</div><div className="qs-product-buy"><p className="eyebrow">{product.content_eyebrow || departmentLabel(product.collection).toUpperCase()}</p><h1>{product.content_headline || product.name}</h1><p className="qs-product-buy__subhead">{product.content_subheadline || product.content_short_description || product.description}</p>{variant.price_amount ? <div className="qs-product-buy__price" aria-label={`Price ${money(variant.price_amount, variant.currency)}`}>{money(variant.price_amount, variant.currency)}</div> : <div className="qs-product-buy__pending">PRICE PENDING VERIFICATION</div>}{product.variants.length > 1 && <label className="qs-product-variant">Variant<select value={variant.variant_id} onChange={(event) => setVariantId(event.target.value)}>{product.variants.map((item) => <option key={item.variant_id} value={item.variant_id}>{item.sku}</option>)}</select></label>}<button className="button qs-product-buy__button" type="button" onClick={add}>{added ? "Added to bag" : "Add to bag"}</button><p className="qs-product-truth">Final availability, price and order state are revalidated server-side before checkout.</p><div className="qs-product-gates"><span>PUBLICATION</span><strong>VERIFIED / ACTIVE</strong></div></div></div>{product.content_story && <Section eyebrow="THE PRODUCT" title="Designed around a clearer travel ritual."><p className="qs-product-story">{product.content_story}</p></Section>}{benefits.length > 0 && <Section eyebrow="WHY IT EXISTS" title="Less friction. More control."><div className="qs-product-grid-three">{benefits.map((item, index) => <article key={index}><span>{String(index + 1).padStart(2, "0")}</span><h3>{text(item.title)}</h3><p>{text(item.text) || text(item.description)}</p></article>)}</div></Section>}{features.length > 0 && <Section eyebrow="DETAILS" title="What is verified about the product."><div className="qs-product-feature-list">{features.map((item, index) => <article key={index}><strong>{text(item.title)}</strong><p>{text(item.text) || text(item.description)}</p></article>)}</div></Section>}{usage.length > 0 && <Section eyebrow="HOW TO USE" title="A simple sequence."><ol className="qs-product-steps">{usage.map((item, index) => <li key={index}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{text(item.title) || `Step ${index + 1}`}</h3><p>{text(item.text) || text(item.description)}</p></div></li>)}</ol></Section>}{specs.length > 0 && <Section eyebrow="SPECIFICATIONS" title="Verified specifications."><dl className="qs-product-specs">{specs.map((item, index) => <div key={index}><dt>{text(item.label) || text(item.title)}</dt><dd>{text(item.value)}</dd></div>)}</dl></Section>}{included.length > 0 && <Section eyebrow="IN THE BOX" title="Included items."><ul className="qs-product-included">{included.map((item, index) => <li key={index}>{text(item.name) || text(item.title)}</li>)}</ul></Section>}{faq.length > 0 && <Section eyebrow="QUESTIONS" title="Frequently asked."><div className="qs-product-faq">{faq.map((item, index) => <details key={index}><summary>{text(item.question) || text(item.title)}</summary><p>{text(item.answer) || text(item.text)}</p></details>)}</div></Section>}<Section eyebrow="QUINCESTONE STANDARD" title="The product earns its place."><p className="qs-product-standard">This product is visible here only because the commerce authority marked it active and published. Supplier identities, internal economics, unpublished evidence, restricted media and unverified claims stay behind the operating boundary.</p></Section></section>; }

export function ShopCartExperience() {
  const { products, loading, error } = useCatalog();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const sync = () => setCart(readCart()); sync();
    let noticeFrame: number | undefined;
    if (new URLSearchParams(window.location.search).get("checkout") === "cancelled") {
      sessionStorage.removeItem("qs-commerce-checkout-attempt");
      noticeFrame = window.requestAnimationFrame(() => setMessage("Checkout was cancelled. Your bag is saved."));
    }
    window.addEventListener("qs-cart-change", sync);
    window.addEventListener("storage", sync);
    return () => {window.removeEventListener("qs-cart-change", sync);window.removeEventListener("storage", sync);if (noticeFrame !== undefined) window.cancelAnimationFrame(noticeFrame);};
  }, []);
  const lines = cart.map(item => {
    const product = products.find(p=>p.variants.some(v=>v.variant_id===item.variantId));
    const variant = product?.variants.find(v=>v.variant_id===item.variantId);
    return { ...item, product, variant };
  });
  const valid = lines.filter(line=>line.product && line.variant?.price_amount != null && line.variant.price_amount > 0);
  const currencies = [...new Set(valid.map(line=>line.variant!.currency.toUpperCase()))];
  const total = valid.reduce((sum,line)=>sum+(line.variant!.price_amount || 0)*line.quantity,0);
  const canCheckout = !loading && !error && lines.length > 0 && valid.length === lines.length && currencies.length === 1 && Number.isSafeInteger(total) && total > 0;
  function updateCart(items: CartItem[]) {
    try {writeCart(items);setMessage("");} catch {setMessage("Your bag could not be updated. Please check browser storage.");}
  }
  async function checkout() {
    setMessage("");
    if (!canCheckout || busy) return;
    if (!email.trim() || !email.includes("@")) {setMessage("Enter a valid email address to continue.");return;}
    setBusy(true);
    try {
      const items = valid.map(line=>({variantId:line.variantId,quantity:line.quantity}));
      const response = await fetch("/api/commerce-checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:email.trim(),items,checkoutAttemptId:checkoutAttempt(email,items)})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout unavailable.");
      window.location.assign(data.checkoutUrl);
    } catch (error) {setMessage(error instanceof Error?error.message:"Checkout unavailable.");setBusy(false);}
  }
  return <section className="shop-cart-page qs2-bag"><nav className="qs2-trail" aria-label="Breadcrumb"><Link to="/">Shop</Link><span aria-hidden="true">/</span><span aria-current="page">Bag</span></nav><h1>Your bag.</h1>
    {!cart.length ? <div className="shop-cart-boundary"><div><strong>Your bag is empty.</strong><p>Find something useful in the collection.</p></div><Link className="button" to="/products">Continue shopping</Link></div> :
    <div className="shop-cart-live"><div className="shop-cart-lines">
      {loading ? <p role="status">Checking your bag…</p> : error ? <p role="alert">The catalog is unavailable. Your bag has been saved; retry shortly.</p> : lines.map(line=><article key={line.variantId} className="qs2-bag-line"><div>
        {line.product ? <Link to={`/product/${line.product.slug}`}><strong>{line.product.name}</strong></Link> : <strong>Product no longer available</strong>}
        <span>{line.variant ? Object.values(line.variant.option_values || {}).filter(Boolean).join(" / ") || line.variant.sku : "Remove to continue checkout"}</span>
        {line.variant?.price_amount != null && line.variant.price_amount > 0 && <span>{money(line.variant.price_amount,line.variant.currency)} each</span>}
        <div className="qs2-quantity"><label>Quantity <select value={line.quantity} disabled={busy} onChange={event=>updateCart(cart.map(item=>item.variantId===line.variantId?{...item,quantity:Number(event.target.value)}:item))}>{Array.from({length:MAX_CART_QUANTITY},(_,i)=>i+1).map(n=><option key={n}>{n}</option>)}</select></label><button type="button" disabled={busy} onClick={()=>updateCart(cart.filter(item=>item.variantId!==line.variantId))}>Remove</button></div>
      </div>{line.variant?.price_amount != null && line.variant.price_amount>0 && <strong>{money(line.variant.price_amount*line.quantity,line.variant.currency)}</strong>}</article>)}
      <Link className="text-link" to="/products">Continue shopping →</Link>
    </div><aside className="shop-checkout-panel"><h2>Order summary</h2><span>Estimated product subtotal</span><strong>{canCheckout ? money(total,currencies[0]) : "Unavailable"}</strong>
      {currencies.length>1 && <p role="alert">Products in different currencies need separate checkouts. Remove items to continue.</p>}
      {!loading&&!error&&valid.length!==lines.length && <p role="alert">Some items are no longer available. Remove them before checkout.</p>}
      <label>Email address<input value={email} onChange={event=>setEmail(event.target.value)} type="email" autoComplete="email" required disabled={busy}/></label>
      <button className="button" type="button" disabled={busy||!canCheckout} onClick={checkout}>{busy?"Preparing secure checkout…":"Continue to secure checkout"}</button>
      <small>Final price and availability are checked before payment.</small><Link className="text-link" to="/shipping">Delivery information</Link><Link className="text-link" to="/returns">Returns</Link>
    </aside></div>}{message&&<p role="status">{message}</p>}
  </section>;
}
