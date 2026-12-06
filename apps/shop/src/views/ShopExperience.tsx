"use client";

import { useEffect, useMemo, useState } from "react";
import { ShopLink as Link } from "../lib/navigation";
import { supabase } from "../lib/supabase";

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
type CartItem = { variantId: string; quantity: number };

function useCatalog() {
  const [rows, setRows] = useState<CatalogRow[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(false);
  useEffect(() => { let active = true; async function load() { if (!supabase) { setLoading(false); return; } const { data, error: queryError } = await supabase.from("commerce_catalog").select("*").order("slug").order("sort_order"); if (!active) return; if (queryError) setError(true); else setRows((data || []) as CatalogRow[]); setLoading(false); } void load(); return () => { active = false; }; }, []);
  const products = useMemo(() => { const map = new Map<string, Product>(); for (const row of rows) { let product = map.get(row.id); if (!product) { product = { id: row.id, slug: row.slug, name: row.name, description: row.description, collection: row.collection, content_eyebrow: row.content_eyebrow, content_headline: row.content_headline, content_subheadline: row.content_subheadline, content_short_description: row.content_short_description, content_story: row.content_story, benefit_blocks: row.benefit_blocks, feature_blocks: row.feature_blocks, specs: row.specs, included_items: row.included_items, usage_steps: row.usage_steps, faq: row.faq, content_shipping: row.content_shipping, content_returns_policy: row.content_returns_policy, content_seo_title: row.content_seo_title, content_seo_description: row.content_seo_description, variants: [], media: [] }; map.set(row.id, product); } if (!product.variants.some((variant) => variant.variant_id === row.variant_id)) product.variants.push(row); if (row.media_id && !product.media.some((media) => media.media_id === row.media_id)) product.media.push(row); } return [...map.values()]; }, [rows]);
  return { products, loading, error };
}
function money(amount: number, currency: string) { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount / 100); }
function readCart(): CartItem[] { try { return JSON.parse(localStorage.getItem("qs-commerce-cart") || "[]") as CartItem[]; } catch { return []; } }
function writeCart(items: CartItem[]) { localStorage.setItem("qs-commerce-cart", JSON.stringify(items)); window.dispatchEvent(new Event("qs-cart-change")); }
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
export function ShopCartExperience() { const { products } = useCatalog(); const [cart, setCart] = useState<CartItem[]>([]); const [email, setEmail] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); useEffect(() => { const sync = () => setCart(readCart()); sync(); if (new URLSearchParams(window.location.search).get("checkout") === "cancelled") sessionStorage.removeItem("qs-commerce-checkout-attempt"); window.addEventListener("qs-cart-change", sync); return () => window.removeEventListener("qs-cart-change", sync); }, []); const lines = cart.map((item) => { const variant = products.flatMap((product) => product.variants.map((v) => ({ ...v, productName: product.name }))).find((v) => v.variant_id === item.variantId); return variant ? { ...item, variant } : null; }).filter(Boolean) as Array<CartItem & { variant: CatalogRow & { productName: string } }>; const total = lines.reduce((sum, line) => sum + (line.variant.price_amount || 0) * line.quantity, 0); async function checkout() { setMessage(""); if (!email || !email.includes("@")) { setMessage("Enter an email address to continue."); return; } if (!lines.length) return; setBusy(true); try { const items = lines.map((line) => ({ variantId: line.variant.variant_id, quantity: line.quantity })); const response = await fetch("/api/commerce-checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, items, checkoutAttemptId: checkoutAttempt(email, items) }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Checkout unavailable."); window.location.assign(data.checkoutUrl); } catch (error) { setMessage(error instanceof Error ? error.message : "Checkout unavailable."); setBusy(false); } } return <section className="shop-cart-page"><p className="eyebrow">QUINCESTONE / BAG</p><h1>Your bag.</h1>{!lines.length ? <div className="shop-cart-boundary"><div><strong>Your bag is empty.</strong><p>Products enter the bag only after they are genuinely published.</p></div><Link className="button" to="/shop">Continue shopping</Link></div> : <div className="shop-cart-live"><div className="shop-cart-lines">{lines.map((line) => <article key={line.variant.variant_id}><div><strong>{line.variant.productName}</strong><span>{line.variant.sku}</span></div><span>{line.quantity} × {money(line.variant.price_amount || 0, line.variant.currency)}</span><button type="button" onClick={() => writeCart(cart.filter((item) => item.variantId !== line.variant.variant_id))}>Remove</button></article>)}</div><aside className="shop-checkout-panel"><span>SERVER-AUTHORITATIVE TOTAL</span><strong>{money(total, lines[0].variant.currency)}</strong><label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" /></label><button className="button" type="button" disabled={busy} onClick={checkout}>{busy ? "Preparing secure checkout…" : "Continue to secure checkout"}</button>{message && <p role="alert">{message}</p>}<small>Final availability, price, payment and order state are verified server-side.</small></aside></div>}</section>; }
