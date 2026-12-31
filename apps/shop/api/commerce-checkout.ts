import { canDeliver } from "./cj-delivery.ts";
import { receiptToken, receiptCookie } from "./receipt.ts";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

type ApiResult = { status: number; body: Record<string, unknown> };
type Line = { variantId: string; sku: string; productName: string; quantity: number; unitAmount: number; currency: string };
type Variant = { id: string; sku: string; price_amount: number | null; currency: string; status: string; inventory_policy: string; commerce_products: unknown };
type Order = { id: string; order_number: number; total_amount: number; currency: string; status: string; checkout_fingerprint: string };
type Payment = { id: string; provider_checkout_session_id: string | null };
type StripeSession = { id: string; url: string; status?: string };

export class PersistenceError extends Error {}
export class DuplicateError extends PersistenceError {}
export class StripeError extends Error {}

export type CheckoutDependencies = {
  issueReceipt?(number: number, token: string): void;
  reconciliationReady(): Promise<boolean>;
  loadVariants(ids: string[]): Promise<Variant[]>;
  loadInventory(variantId: string): Promise<number | null>;
  insertOrder(value: Record<string, unknown>): Promise<Order>;
  findOrder(attemptId: string): Promise<Order | null>;
  upsertItems(values: Array<Record<string, unknown>>): Promise<void>;
  insertPayment(value: Record<string, unknown>): Promise<Payment>;
  findPayment(orderId: string): Promise<Payment | null>;
  recordSession(paymentId: string, sessionId: string): Promise<void>;
  createStripeSession(params: URLSearchParams, idempotencyKey: string): Promise<StripeSession>;
  retrieveStripeSession(sessionId: string): Promise<StripeSession>;
};

function parseBody(body: unknown): Record<string, unknown> {
  if (typeof body === "string") body = JSON.parse(body);
  return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : {};
}

export function checkoutPublicOrigin(environment: Record<string, string | undefined> = process.env) {
  const configured = environment.SHOP_PUBLIC_URL?.trim();
  if (configured) {
    const url = new URL(configured);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error("SHOP_PUBLIC_URL must be an HTTPS origin");
    return url.origin;
  }
  if (environment.VERCEL_ENV !== "production" && environment.VERCEL_URL) return new URL(`https://${environment.VERCEL_URL}`).origin;
  return "https://shop.quincestone.com";
}

function normalizeAddress(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  if (typeof source.country !== "string" || !/^[A-Za-z]{2}$/.test(source.country.trim())) return {};
  const limits: Record<string, number> = { name: 120, line1: 200, line2: 200, city: 120, state: 120, postal_code: 32, country: 2 };
  return Object.fromEntries(Object.entries(limits).flatMap(([key, limit]) => typeof source[key] === "string" ? [[key, key === "country" ? source.country!.toString().trim().toUpperCase() : (source[key] as string).trim().slice(0, limit)]] : []));
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  return JSON.stringify(value);
}

function fingerprint(email: string, address: Record<string, string>, lines: Line[]) {
  return createHash("sha256").update(stable({ email: email.toLowerCase(), address, lines: [...lines].sort((a, b) => a.variantId.localeCompare(b.variantId)) })).digest("hex");
}

function productFor(variant: Variant) {
  return Array.isArray(variant.commerce_products) ? variant.commerce_products[0] as Record<string, unknown> : variant.commerce_products as Record<string, unknown> | null;
}

export async function processCheckout(rawBody: unknown, baseUrl: string, deps: CheckoutDependencies): Promise<ApiResult> {
  let body: Record<string, unknown>;
  try { body = parseBody(rawBody); } catch { return { status: 400, body: { error: "Checkout request could not be processed." } }; }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
  const attemptId = typeof body.checkoutAttemptId === "string" ? body.checkoutAttemptId.toLowerCase() : "";
  if (!rawItems.length || rawItems.length > 50 || !email || !email.includes("@") || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId)) return { status: 400, body: { error: "Valid cart items, email, and checkout attempt are required." } };

  const quantities = new Map<string, number>();
  for (const rawItem of rawItems) {
    const item = rawItem && typeof rawItem === "object" ? rawItem as Record<string, unknown> : {};
    const variantId = typeof item.variantId === "string" ? item.variantId.toLowerCase() : "";
    const quantity = item.quantity;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(variantId) || !Number.isInteger(quantity) || (quantity as number) < 1) return { status: 400, body: { error: "Cart is invalid." } };
    const combined = (quantities.get(variantId) || 0) + (quantity as number);
    if (combined > 20) return { status: 400, body: { error: "Cart quantity is invalid." } };
    quantities.set(variantId, combined);
  }

  try {
    const ids = [...quantities.keys()].sort();
    const variants = await deps.loadVariants(ids);
    if (variants.length !== ids.length) return { status: 409, body: { error: "One or more products are no longer available." } };
    const lines: Line[] = [];
    for (const variantId of ids) {
      const variant = variants.find((candidate) => candidate.id === variantId);
      const product = variant ? productFor(variant) : null;
      if (!variant || variant.status !== "active" || !Number.isInteger(variant.price_amount) || (variant.price_amount || 0) <= 0 || product?.lifecycle_status !== "active" || product?.merchandising_status !== "published" || product?.publication_state !== "published") return { status: 409, body: { error: "A product is not currently sellable." } };
      if (typeof variant.currency !== "string" || !/^[A-Za-z]{3}$/.test(variant.currency)) return { status: 409, body: { error: "A product has an invalid currency." } };
      const quantity = quantities.get(variantId)!;
      // A supplier policy describes who fulfils the order. It is not proof of stock.
      const available = await deps.loadInventory(variantId);
      if (available === null || !Number.isSafeInteger(available) || available < quantity) {
        return { status: 409, body: { error: "A product does not have verified availability." } };
      }
      if (/^CJ-/i.test(variant.sku) && variant.currency.toUpperCase() !== "USD") return { status: 409, body: { error: "CJ products require a fixed USD price." } };
      lines.push({ variantId, sku: variant.sku, productName: String(product.name || "Product"), quantity, unitAmount: variant.price_amount!, currency: variant.currency.toUpperCase() });
    }

    const currency = lines[0].currency;
    if (lines.some((line) => line.currency !== currency)) return { status: 409, body: { error: "Mixed currencies are not supported in one checkout." } };
    const subtotal = lines.reduce((sum, line) => sum + line.unitAmount * line.quantity, 0);
    // commerce_orders stores minor units in PostgreSQL integer columns.
    if (!Number.isSafeInteger(subtotal) || subtotal > 2_147_483_647) return { status: 409, body: { error: "Cart total exceeds the supported amount." } };
    if ((body.expectedSubtotal !== undefined && body.expectedSubtotal !== subtotal) ||
        (body.expectedCurrency !== undefined && String(body.expectedCurrency).toUpperCase() !== currency)) {
      return { status: 409, body: { error: "Review the updated total before checkout." } };
    }
    const address = normalizeAddress(body.shippingAddress);
    if (!address.name || !address.line1 || !address.city || !/^[A-Z]{2}$/.test(address.country || "")) {
      return { status: 400, body: { error: "A complete delivery address is required." } };
    }
    for (const line of lines) {
      if (!/^CJ-/i.test(line.sku)) continue;
      if (!address.postal_code || (address.country==="US" && (!address.state || !/^[0-9]{5}(-[0-9]{4})?$/.test(address.postal_code)))) {
        return {status:400,body:{code:"delivery_address",error:"Check your postal code and include a state for US delivery."}};
      }
      if (!canDeliver(line.sku,line.unitAmount,address.country)) {
        return {status:409,body:{code:"delivery_review",error:"This item or delivery destination needs review."}};
      }
    }
    if (!await deps.reconciliationReady().catch(() => false)) {
      return { status: 503, body: { code: "checkout_unavailable", error: "Checkout is temporarily unavailable. Your bag is saved on this device." } };
    }
    const checkoutFingerprint = fingerprint(email, address, lines);
    let order: Order;
    try {
      order = await deps.insertOrder({ checkout_attempt_id: attemptId, checkout_fingerprint: checkoutFingerprint, email, shipping_address: address, billing_address: address, subtotal_amount: subtotal, discount_amount: 0, shipping_amount: 0, tax_amount: 0, total_amount: subtotal, currency, status: "pending_payment" });
    } catch (error) {
      if (!(error instanceof DuplicateError)) throw error;
      const existing = await deps.findOrder(attemptId);
      if (!existing || existing.checkout_fingerprint !== checkoutFingerprint || existing.total_amount !== subtotal || existing.currency !== currency || existing.status !== "pending_payment") return { status: 409, body: { error: "This checkout attempt cannot be reused." } };
      order = existing;
    }

    if (!Number.isSafeInteger(order.order_number) || order.order_number<1 || order.order_number>999999999999999 ||
        !order.id || order.status!=="pending_payment" || order.currency!==currency ||
        order.total_amount!==subtotal || order.checkout_fingerprint!==checkoutFingerprint) {
      throw new PersistenceError("Order confirmation mismatch");
    }
    await deps.upsertItems(lines.map((line) => ({ order_id: order.id, variant_id: line.variantId, sku: line.sku, product_name: line.productName, option_values: {}, quantity: line.quantity, unit_price_amount: line.unitAmount, line_total_amount: line.unitAmount * line.quantity, currency: line.currency })));
    let payment: Payment;
    try {
      payment = await deps.insertPayment({ order_id: order.id, provider: "stripe", amount: order.total_amount, currency: order.currency, status: "pending", verified: false });
    } catch (error) {
      if (!(error instanceof DuplicateError)) throw error;
      const existing = await deps.findPayment(order.id);
      if (!existing) throw new PersistenceError("Payment lookup failed");
      payment = existing;
    }

    let stripeSession: StripeSession;
    if (payment.provider_checkout_session_id) {
      stripeSession = await deps.retrieveStripeSession(payment.provider_checkout_session_id);
      if (stripeSession.id!==payment.provider_checkout_session_id) throw new StripeError("Session mismatch");
    } else {
      const params = new URLSearchParams();
      params.set("mode", "payment");
      params.set("success_url", `${baseUrl}/order/${order.order_number}?session_id={CHECKOUT_SESSION_ID}`);
      params.set("cancel_url", `${baseUrl}/bag?checkout=cancelled`);
      params.set("customer_email", email);
      params.set("client_reference_id", order.id);
      params.set("metadata[order_id]", order.id);
      params.set("metadata[checkout_attempt_id]", attemptId);
      lines.forEach((line, index) => {
        params.set(`line_items[${index}][price_data][currency]`, line.currency.toLowerCase());
        params.set(`line_items[${index}][price_data][product_data][name]`, line.productName);
        params.set(`line_items[${index}][price_data][product_data][metadata][sku]`, line.sku);
        params.set(`line_items[${index}][price_data][unit_amount]`, String(line.unitAmount));
        params.set(`line_items[${index}][quantity]`, String(line.quantity));
      });
      stripeSession = await deps.createStripeSession(params, `qs_checkout_${attemptId}_${checkoutFingerprint}`);
      await deps.recordSession(payment.id, stripeSession.id);
    }

    if (!stripeSession.id || !stripeSession.url || (stripeSession.status && stripeSession.status !== "open")) return { status: 409, body: { error: "This checkout session is no longer available." } };
    deps.issueReceipt?.(order.order_number, receiptToken(order.id, attemptId, payment.id, stripeSession.id));
    return { status: 200, body: { checkoutUrl: stripeSession.url, orderNumber: order.order_number } };
  } catch (error) {
    if (error instanceof StripeError) return { status: 502, body: { error: "Stripe could not create checkout." } };
    if (error instanceof PersistenceError) return { status: 503, body: { error: "Checkout could not be persisted. Retry the same checkout attempt." } };
    return { status: 500, body: { error: "Checkout could not be completed." } };
  }
}

// Supabase is intentionally untyped here because this server-only API is outside the generated browser schema.
export function realDependencies(supabase: any, stripeSecret: string): CheckoutDependencies {
  const required = <T>(data: T | null, error: { code?: string; message?: string } | null, message: string): T => {
    if (error?.code === "23505") throw new DuplicateError(message);
    if (error || data === null) throw new PersistenceError(message);
    return data;
  };
  const stripeRequest = async (url: string, init: { method: string; headers: Record<string, string>; body?: URLSearchParams }): Promise<StripeSession> => {
    const keyMode=/^(?:sk|rk)_(test|live)_[A-Za-z0-9]+$/.exec(stripeSecret)?.[1];
    if (!keyMode) throw new StripeError("Unrecognized Stripe credential format");
    const response = await fetch(url, {...init,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
    const session = await response.json() as StripeSession & {livemode?:boolean};
    if (!response.ok || typeof session?.id!=="string" || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(session.id) ||
        !session.id.startsWith("cs_"+keyMode+"_") || session.livemode!==(keyMode==="live") ||
        typeof session.url!=="string" || !session.url.startsWith("https://checkout.stripe.com/")) throw new StripeError("Stripe request failed");
    const hosted=new URL(session.url);
    if (hosted.origin!=="https://checkout.stripe.com" || !["/c/pay/"+session.id, "/g/pay/"+session.id].includes(hosted.pathname)) {
      throw new StripeError("Unexpected Stripe checkout destination");
    }
    return session;
  };
  return {
    async reconciliationReady() {
      if (!process.env.STRIPE_WEBHOOK_SECRET?.trim()) return false;
      const { data, error } = await supabase.rpc("shop_payment_processing_ready");
      return !error && data === true;
    },
    async loadVariants(ids) { const { data, error } = await supabase.from("commerce_variants").select("id,sku,price_amount,currency,status,inventory_policy,product_id,commerce_products!inner(id,name,slug,lifecycle_status,merchandising_status,publication_state)").in("id", ids); return required(data as Variant[] | null, error, "Variant read failed"); },
    async loadInventory(variantId) { const { data, error } = await supabase.from("commerce_inventory").select("available").eq("variant_id", variantId).maybeSingle(); if (error) throw new PersistenceError("Inventory read failed"); return typeof data?.available === "number" ? data.available : null; },
    async insertOrder(value) { const { data, error } = await supabase.from("commerce_orders").insert(value).select("id,order_number,total_amount,currency,status,checkout_fingerprint").single(); return required(data as Order | null, error, "Order insert failed"); },
    async findOrder(attemptId) { const { data, error } = await supabase.from("commerce_orders").select("id,order_number,total_amount,currency,status,checkout_fingerprint").eq("checkout_attempt_id", attemptId).maybeSingle(); if (error) throw new PersistenceError("Order lookup failed"); return data as Order | null; },
    async upsertItems(values) { const { error } = await supabase.from("commerce_order_items").upsert(values, { onConflict: "order_id,variant_id" }); if (error) throw new PersistenceError("Order item persistence failed"); },
    async insertPayment(value) { const { data, error } = await supabase.from("commerce_payments").insert(value).select("id,provider_checkout_session_id").single(); return required(data as Payment | null, error, "Payment insert failed"); },
    async findPayment(orderId) { const { data, error } = await supabase.from("commerce_payments").select("id,provider_checkout_session_id").eq("order_id", orderId).eq("provider", "stripe").maybeSingle(); if (error) throw new PersistenceError("Payment lookup failed"); return data as Payment | null; },
    async recordSession(paymentId, sessionId) {
      // Bind only an unbound payment: a verified webhook or concurrent checkout may have won the race.
      const { data, error } = await supabase.from("commerce_payments")
        .update({ provider_checkout_session_id: sessionId })
        .eq("id", paymentId).is("provider_checkout_session_id", null).select("id").maybeSingle();
      if (error) throw new PersistenceError("Payment session persistence failed");
      if (data) return;
      // An identical binding is an idempotent success; never overwrite or accept a contradictory binding.
      const { data: existing, error: readError } = await supabase.from("commerce_payments")
        .select("provider_checkout_session_id").eq("id", paymentId).maybeSingle();
      if (readError || !existing || existing.provider_checkout_session_id !== sessionId) {
        throw new PersistenceError("Payment session persistence failed");
      }
    },
    async createStripeSession(params, idempotencyKey) { return stripeRequest("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${stripeSecret}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": idempotencyKey }, body: params }); },
    async retrieveStripeSession(sessionId) { return stripeRequest(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, { method: "GET", headers: { Authorization: `Bearer ${stripeSecret}` } }); },
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!stripeSecret || !supabaseUrl || !serviceKey) return res.status(503).json({ error: "Commerce checkout is not configured." });
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  let publicOrigin: string;
  try { publicOrigin = checkoutPublicOrigin(); } catch { return res.status(503).json({ error: "Commerce checkout is not configured." }); }
  const deps = realDependencies(supabase, stripeSecret);
  deps.issueReceipt = (number, token) => res.setHeader("Set-Cookie", receiptCookie(number,token));
  res.setHeader("Cache-Control","private, no-store");
  const result = await processCheckout(req.body, publicOrigin, deps);
  return res.status(result.status).json(result.body);
}
