import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const config = { api: { bodyParser: false } };

type ApiResult = { status: number; body: Record<string, unknown> };
export type StripeEvent = { id: string; type: string; data: { object: Record<string, any> } };
export type WebhookPayment = { id: string; order_id: string; amount: number; currency: string; status: string };
export type OrderTransition = { updated: boolean; status: string | null };
export type StripeRefund = { id: string; amount: number; status: string };
export type RefundRecord = { order_id: string; payment_id: string; provider_refund_id: string; amount: number; currency: string };

export class WebhookPersistenceError extends Error {}
export class WebhookDuplicateError extends WebhookPersistenceError {}

// Every write is conditional on the prior state, so a retried or out-of-order
// event can never move an order backwards. Any failed read or write throws,
// which returns 500 and makes Stripe redeliver the event.
export type WebhookDependencies = {
  findPaymentBySession(sessionId: string): Promise<WebhookPayment | null>;
  findPaymentByIntent(paymentIntentId: string): Promise<WebhookPayment | null>;
  // Returns the payment's status after the conditional update.
  markPaymentSucceeded(paymentId: string, eventId: string, paymentIntentId: string | null): Promise<string | null>;
  markOrderPaid(orderId: string): Promise<OrderTransition>;
  ensureFulfillment(orderId: string): Promise<void>;
  cancelPendingCheckout(payment: WebhookPayment): Promise<void>;
  listChargeRefunds(chargeId: string): Promise<StripeRefund[]>;
  insertRefund(value: RefundRecord): Promise<void>;
  markPaymentRefunded(paymentId: string, full: boolean): Promise<void>;
  markOrderRefunded(orderId: string): Promise<void>;
  recordAudit(action: string, resourceId: string, metadata: Record<string, unknown>): Promise<void>;
};

const PAID_ORDER_STATES = new Set(["paid", "fulfillment_required", "fulfilled", "delivered"]);

export function verifyStripeSignature(payload: Buffer, header: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)) {
  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  // Stripe sends one v1 signature per active secret during rotation.
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.${payload.toString("utf8")}`).digest("hex"), "utf8");
  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, "utf8");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  });
}

function sameMoney(amount: unknown, currency: unknown, payment: WebhookPayment) {
  return Number.isInteger(amount) && amount === payment.amount && typeof currency === "string" && currency.toUpperCase() === payment.currency.toUpperCase();
}

async function reconcilePaidSession(event: StripeEvent, deps: WebhookDependencies): Promise<ApiResult> {
  const session = event.data.object;
  const orderId = typeof session.metadata?.order_id === "string" ? session.metadata.order_id : session.client_reference_id;
  // Delayed payment methods complete the session unpaid; the async_payment_succeeded event follows.
  if (typeof orderId !== "string" || !orderId || session.payment_status !== "paid") return { status: 200, body: { received: true, reconciled: false } };
  const payment = await deps.findPaymentBySession(String(session.id));
  // The session may be persisted after Stripe already sent the event; 409 asks Stripe to retry.
  if (!payment || payment.order_id !== orderId) return { status: 409, body: { error: "Payment record not found." } };
  if (!sameMoney(session.amount_total, session.currency, payment)) {
    await deps.recordAudit("payment.amount_mismatch", orderId, { event_id: event.id, session_id: session.id, expected_amount: payment.amount, expected_currency: payment.currency, received_amount: session.amount_total, received_currency: session.currency });
    return { status: 200, body: { received: true, reconciled: false, review: true } };
  }
  const paymentStatus = await deps.markPaymentSucceeded(payment.id, event.id, typeof session.payment_intent === "string" ? session.payment_intent : null);
  // A refund or cancellation can land between a partial failure and Stripe's retry; never fulfil it.
  if (paymentStatus !== "succeeded") {
    await deps.recordAudit("payment.not_payable", orderId, { event_id: event.id, session_id: session.id, payment_status: paymentStatus });
    return { status: 200, body: { received: true, reconciled: false, review: true } };
  }
  const order = await deps.markOrderPaid(orderId);
  if (!order.updated && !PAID_ORDER_STATES.has(order.status ?? "")) {
    await deps.recordAudit("payment.order_not_payable", orderId, { event_id: event.id, session_id: session.id, order_status: order.status });
    return { status: 200, body: { received: true, reconciled: false, review: true } };
  }
  await deps.ensureFulfillment(orderId);
  return { status: 200, body: { received: true, reconciled: true, duplicate: !order.updated } };
}

async function expireSession(event: StripeEvent, deps: WebhookDependencies): Promise<ApiResult> {
  const payment = await deps.findPaymentBySession(String(event.data.object.id));
  if (payment) await deps.cancelPendingCheckout(payment);
  return { status: 200, body: { received: true } };
}

async function recordRefunds(event: StripeEvent, deps: WebhookDependencies): Promise<ApiResult> {
  const charge = event.data.object;
  if (typeof charge.payment_intent !== "string") return { status: 200, body: { received: true, ignored: true } };
  const payment = await deps.findPaymentByIntent(charge.payment_intent);
  if (!payment) return { status: 200, body: { received: true, ignored: true } };
  const refunded = Number(charge.amount_refunded);
  if (!Number.isInteger(refunded) || refunded <= 0 || typeof charge.currency !== "string" || charge.currency.toUpperCase() !== payment.currency.toUpperCase()) {
    await deps.recordAudit("refund.unexpected_amount", payment.order_id, { event_id: event.id, charge_id: charge.id, amount_refunded: charge.amount_refunded, currency: charge.currency });
    return { status: 200, body: { received: true, reconciled: false, review: true } };
  }

  // Every refund is keyed by its stable Stripe id, so concurrent or out-of-order deliveries cannot double count.
  const succeeded = (refunds: unknown) => Array.isArray(refunds) ? (refunds as Array<Record<string, unknown>>).filter((refund): refund is StripeRefund => refund.status === "succeeded" && typeof refund.id === "string" && Number.isInteger(refund.amount)) : [];
  const total = (refunds: StripeRefund[]) => refunds.reduce((sum, refund) => sum + refund.amount, 0);
  let listed = succeeded(charge.refunds?.data);
  // Recent Stripe API versions omit charge.refunds from the event, so fetch the authoritative list.
  if (total(listed) !== refunded) listed = succeeded(await deps.listChargeRefunds(String(charge.id)));
  // Stripe's refund list can briefly lag the charge total; 500 makes Stripe redeliver.
  if (total(listed) !== refunded) throw new WebhookPersistenceError("Stripe refund list does not match the charge total");
  for (const refund of listed) {
    try { await deps.insertRefund({ order_id: payment.order_id, payment_id: payment.id, provider_refund_id: refund.id, amount: refund.amount, currency: payment.currency }); }
    catch (error) { if (!(error instanceof WebhookDuplicateError)) throw error; }
  }

  const full = refunded >= payment.amount;
  await deps.markPaymentRefunded(payment.id, full);
  if (full) await deps.markOrderRefunded(payment.order_id);
  return { status: 200, body: { received: true, reconciled: true } };
}

export async function processWebhookEvent(event: StripeEvent, deps: WebhookDependencies): Promise<ApiResult> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return reconcilePaidSession(event, deps);
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      return expireSession(event, deps);
    case "charge.refunded":
      return recordRefunds(event, deps);
    default:
      // payment_intent.payment_failed is intentionally ignored: Checkout lets the
      // buyer retry inside the same session, so only expiry ends the order.
      return { status: 200, body: { received: true, ignored: true } };
  }
}

// Supabase is intentionally untyped here because this server-only API is outside the generated browser schema.
export function realWebhookDependencies(supabase: any, stripeSecret: string): WebhookDependencies {
  const check = (error: { code?: string } | null, message: string) => {
    if (error?.code === "23505") throw new WebhookDuplicateError(message);
    if (error) throw new WebhookPersistenceError(message);
  };
  const paymentColumns = "id,order_id,amount,currency,status";
  const now = () => new Date().toISOString();
  return {
    async findPaymentBySession(sessionId) { const { data, error } = await supabase.from("commerce_payments").select(paymentColumns).eq("provider", "stripe").eq("provider_checkout_session_id", sessionId).maybeSingle(); check(error, "Payment lookup failed"); return data as WebhookPayment | null; },
    async findPaymentByIntent(intentId) { const { data, error } = await supabase.from("commerce_payments").select(paymentColumns).eq("provider", "stripe").eq("provider_payment_intent_id", intentId).maybeSingle(); check(error, "Payment lookup failed"); return data as WebhookPayment | null; },
    async markPaymentSucceeded(paymentId, eventId, paymentIntentId) {
      const { data, error } = await supabase.from("commerce_payments").update({ provider_event_id: eventId, provider_payment_intent_id: paymentIntentId, verified: true, status: "succeeded", updated_at: now() }).eq("id", paymentId).in("status", ["pending", "processing"]).select("id");
      check(error, "Payment update failed");
      if (Array.isArray(data) && data.length) return "succeeded";
      const current = await supabase.from("commerce_payments").select("status").eq("id", paymentId).maybeSingle();
      check(current.error, "Payment lookup failed");
      return (current.data as { status: string } | null)?.status ?? null;
    },
    async markOrderPaid(orderId) {
      const { data, error } = await supabase.from("commerce_orders").update({ status: "fulfillment_required", paid_at: now(), updated_at: now() }).eq("id", orderId).eq("status", "pending_payment").select("id");
      check(error, "Order update failed");
      if (Array.isArray(data) && data.length) return { updated: true, status: "fulfillment_required" };
      const current = await supabase.from("commerce_orders").select("status").eq("id", orderId).maybeSingle();
      check(current.error, "Order lookup failed");
      return { updated: false, status: (current.data as { status: string } | null)?.status ?? null };
    },
    async ensureFulfillment(orderId) {
      const { data, error } = await supabase.from("commerce_fulfillments").select("id").eq("order_id", orderId).limit(1);
      check(error, "Fulfillment lookup failed");
      if (Array.isArray(data) && data.length) return;
      const inserted = await supabase.from("commerce_fulfillments").insert({ order_id: orderId, source: "supplier", status: "required" });
      check(inserted.error, "Fulfillment insert failed");
    },
    async cancelPendingCheckout(payment) {
      const paymentUpdate = await supabase.from("commerce_payments").update({ status: "cancelled", updated_at: now() }).eq("id", payment.id).in("status", ["pending", "processing"]);
      check(paymentUpdate.error, "Payment cancellation failed");
      const orderUpdate = await supabase.from("commerce_orders").update({ status: "cancelled", cancelled_at: now(), updated_at: now() }).eq("id", payment.order_id).eq("status", "pending_payment");
      check(orderUpdate.error, "Order cancellation failed");
    },
    async listChargeRefunds(chargeId) {
      const refunds: StripeRefund[] = [];
      let startingAfter: string | undefined;
      do {
        const query = new URLSearchParams({ charge: chargeId, limit: "100", ...(startingAfter ? { starting_after: startingAfter } : {}) });
        const response = await fetch(`https://api.stripe.com/v1/refunds?${query}`, { headers: { Authorization: `Bearer ${stripeSecret}` } });
        const page = await response.json().catch(() => null) as { data?: StripeRefund[]; has_more?: boolean } | null;
        if (!response.ok || !Array.isArray(page?.data)) throw new WebhookPersistenceError("Stripe refund lookup failed");
        refunds.push(...page.data);
        startingAfter = page.has_more ? page.data.at(-1)?.id : undefined;
      } while (startingAfter);
      return refunds;
    },
    async insertRefund(value) { const { error } = await supabase.from("commerce_refunds").insert({ ...value, provider: "stripe", status: "succeeded" }); check(error, "Refund insert failed"); },
    async markPaymentRefunded(paymentId, full) { const { error } = await supabase.from("commerce_payments").update({ status: full ? "refunded" : "partially_refunded", updated_at: now() }).eq("id", paymentId).in("status", full ? ["succeeded", "partially_refunded"] : ["succeeded"]); check(error, "Payment refund update failed"); },
    async markOrderRefunded(orderId) { const { error } = await supabase.from("commerce_orders").update({ status: "refunded", updated_at: now() }).eq("id", orderId).in("status", ["paid", "fulfillment_required", "fulfilled", "delivered", "returned"]); check(error, "Order refund update failed"); },
    async recordAudit(action, resourceId, metadata) { const { error } = await supabase.from("commerce_audit_events").insert({ action, resource_type: "order", resource_id: resourceId, metadata }); check(error, "Audit insert failed"); },
  };
}

async function rawBody(req: any): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const signature = req.headers?.["stripe-signature"];
  if (!secret || !supabaseUrl || !serviceKey || !stripeSecret) return res.status(503).json({ error: "Commerce webhook is not configured." });
  if (typeof signature !== "string") return res.status(400).json({ error: "Missing Stripe signature." });
  const payload = await rawBody(req);
  if (!verifyStripeSignature(payload, signature, secret)) return res.status(400).json({ error: "Invalid Stripe signature." });

  let event: StripeEvent;
  try {
    event = JSON.parse(payload.toString("utf8")) as StripeEvent;
    if (typeof event?.id !== "string" || typeof event.type !== "string" || !event.data?.object) throw new Error("Malformed event");
  } catch {
    return res.status(400).json({ error: "Webhook event could not be parsed." });
  }

  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const result = await processWebhookEvent(event, realWebhookDependencies(supabase, stripeSecret));
    return res.status(result.status).json(result.body);
  } catch {
    // Non-2xx makes Stripe redeliver; a paid order must never be left unreconciled silently.
    return res.status(500).json({ error: "Webhook event could not be persisted." });
  }
}
