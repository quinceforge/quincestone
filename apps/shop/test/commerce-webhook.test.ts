import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { WebhookDuplicateError, WebhookPersistenceError, processWebhookEvent, verifyStripeSignature, type StripeEvent, type WebhookDependencies, type WebhookPayment } from "../api/commerce-webhook";

const payment: WebhookPayment = { id: "payment-1", order_id: "order-1", amount: 5000, currency: "USD", status: "pending" };

function dependencies(overrides: Partial<WebhookDependencies> = {}) {
  const deps: WebhookDependencies = {
    findPaymentBySession: vi.fn(async () => payment),
    findPaymentByIntent: vi.fn(async () => ({ ...payment, status: "succeeded" })),
    markPaymentSucceeded: vi.fn(async (): Promise<string | null> => "succeeded"),
    markOrderPaid: vi.fn(async () => ({ updated: true, status: "fulfillment_required" })),
    ensureFulfillment: vi.fn(async () => undefined),
    cancelPendingCheckout: vi.fn(async () => undefined),
    listChargeRefunds: vi.fn(async () => []),
    insertRefund: vi.fn(async () => undefined),
    markPaymentRefunded: vi.fn(async () => undefined),
    markOrderRefunded: vi.fn(async () => undefined),
    recordAudit: vi.fn(async () => undefined),
    ...overrides,
  };
  return deps;
}

function completed(object: Record<string, unknown> = {}, type = "checkout.session.completed"): StripeEvent {
  return { id: "evt_1", type, data: { object: { id: "cs_test_1", payment_status: "paid", amount_total: 5000, currency: "usd", payment_intent: "pi_1", metadata: { order_id: "order-1" }, ...object } } };
}

function sign(payload: string, secret: string, timestamp: number) {
  return createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
}

describe("Stripe signature verification", () => {
  const payload = Buffer.from('{"id":"evt_1"}');
  const now = 1_800_000_000;

  it("accepts a valid signature and rejects a tampered one", () => {
    expect(verifyStripeSignature(payload, `t=${now},v1=${sign(payload.toString(), "whsec_a", now)}`, "whsec_a", now)).toBe(true);
    expect(verifyStripeSignature(Buffer.from('{"id":"evt_2"}'), `t=${now},v1=${sign(payload.toString(), "whsec_a", now)}`, "whsec_a", now)).toBe(false);
  });

  it("accepts any matching v1 signature during secret rotation", () => {
    const header = `t=${now},v1=${sign(payload.toString(), "whsec_old", now)},v1=${sign(payload.toString(), "whsec_new", now)}`;
    expect(verifyStripeSignature(payload, header, "whsec_new", now)).toBe(true);
  });

  it("rejects stale or malformed timestamps", () => {
    expect(verifyStripeSignature(payload, `t=${now - 301},v1=${sign(payload.toString(), "whsec_a", now - 301)}`, "whsec_a", now)).toBe(false);
    expect(verifyStripeSignature(payload, `t=abc,v1=${sign(payload.toString(), "whsec_a", now)}`, "whsec_a", now)).toBe(false);
  });
});

describe("commerce webhook reconciliation", () => {
  it("marks a paid session's payment and order only after amounts match", async () => {
    const deps = dependencies();
    const result = await processWebhookEvent(completed(), deps);
    expect(result).toEqual({ status: 200, body: { received: true, reconciled: true, duplicate: false } });
    expect(deps.markPaymentSucceeded).toHaveBeenCalledWith("payment-1", "evt_1", "pi_1");
    expect(deps.markOrderPaid).toHaveBeenCalledWith("order-1");
    expect(deps.ensureFulfillment).toHaveBeenCalledWith("order-1");
  });

  it("does not mark an order paid when Stripe's amount or currency differs", async () => {
    for (const change of [{ amount_total: 4999 }, { currency: "eur" }]) {
      const deps = dependencies();
      const result = await processWebhookEvent(completed(change), deps);
      expect(result.body).toMatchObject({ reconciled: false, review: true });
      expect(deps.markPaymentSucceeded).not.toHaveBeenCalled();
      expect(deps.markOrderPaid).not.toHaveBeenCalled();
      expect(deps.recordAudit).toHaveBeenCalledWith("payment.amount_mismatch", "order-1", expect.objectContaining({ expected_amount: 5000 }));
    }
  });

  it("ignores unpaid sessions until the async payment succeeds", async () => {
    const deps = dependencies();
    expect((await processWebhookEvent(completed({ payment_status: "unpaid" }), deps)).body).toMatchObject({ reconciled: false });
    expect(deps.markOrderPaid).not.toHaveBeenCalled();
    expect((await processWebhookEvent(completed({}, "checkout.session.async_payment_succeeded"), deps)).body).toMatchObject({ reconciled: true });
  });

  it("asks Stripe to retry when the payment record is not persisted yet", async () => {
    const deps = dependencies({ findPaymentBySession: vi.fn(async () => null) });
    expect((await processWebhookEvent(completed(), deps)).status).toBe(409);
    const mismatched = dependencies({ findPaymentBySession: vi.fn(async () => ({ ...payment, order_id: "order-2" })) });
    expect((await processWebhookEvent(completed(), mismatched)).status).toBe(409);
  });

  it("treats redelivery of an already paid order as an idempotent success", async () => {
    const deps = dependencies({ markOrderPaid: vi.fn(async () => ({ updated: false, status: "fulfilled" })) });
    expect((await processWebhookEvent(completed(), deps)).body).toEqual({ received: true, reconciled: true, duplicate: true });
    expect(deps.ensureFulfillment).toHaveBeenCalledWith("order-1");
    expect(deps.recordAudit).not.toHaveBeenCalled();
  });

  it("never fulfils a payment refunded before the paid event was retried", async () => {
    const deps = dependencies({ markPaymentSucceeded: vi.fn(async () => "refunded") });
    expect((await processWebhookEvent(completed(), deps)).body).toMatchObject({ reconciled: false, review: true });
    expect(deps.markOrderPaid).not.toHaveBeenCalled();
    expect(deps.ensureFulfillment).not.toHaveBeenCalled();
    expect(deps.recordAudit).toHaveBeenCalledWith("payment.not_payable", "order-1", expect.objectContaining({ payment_status: "refunded" }));
  });

  it("never revives a cancelled or refunded order and records it for review", async () => {
    const deps = dependencies({ markOrderPaid: vi.fn(async () => ({ updated: false, status: "cancelled" })) });
    expect((await processWebhookEvent(completed(), deps)).body).toMatchObject({ reconciled: false, review: true });
    expect(deps.ensureFulfillment).not.toHaveBeenCalled();
    expect(deps.recordAudit).toHaveBeenCalledWith("payment.order_not_payable", "order-1", expect.objectContaining({ order_status: "cancelled" }));
  });

  it("propagates persistence failures so the handler returns a retryable error", async () => {
    const deps = dependencies({ markOrderPaid: vi.fn(async () => { throw new WebhookPersistenceError("down"); }) });
    await expect(processWebhookEvent(completed(), deps)).rejects.toBeInstanceOf(WebhookPersistenceError);
  });

  it("cancels only pending checkouts when a session expires", async () => {
    const deps = dependencies();
    await processWebhookEvent({ id: "evt_2", type: "checkout.session.expired", data: { object: { id: "cs_test_1" } } }, deps);
    expect(deps.cancelPendingCheckout).toHaveBeenCalledWith(payment);
  });

  it("does not cancel an order on a single failed card attempt", async () => {
    const deps = dependencies();
    expect((await processWebhookEvent({ id: "evt_3", type: "payment_intent.payment_failed", data: { object: { id: "pi_1" } } }, deps)).body).toMatchObject({ ignored: true });
    expect(deps.cancelPendingCheckout).not.toHaveBeenCalled();
  });
});

describe("commerce webhook refunds", () => {
  const refund = (object: Record<string, unknown>): StripeEvent => ({ id: "evt_r", type: "charge.refunded", data: { object: { id: "ch_1", payment_intent: "pi_1", currency: "usd", amount: 5000, ...object } } });

  it("records each listed Stripe refund by its own id and ignores duplicates", async () => {
    const insertRefund = vi.fn(async (value: { provider_refund_id: string }) => { if (value.provider_refund_id === "re_1") throw new WebhookDuplicateError("dup"); });
    const deps = dependencies({ insertRefund });
    await processWebhookEvent(refund({ amount_refunded: 3000, refunds: { data: [{ id: "re_1", amount: 1000, status: "succeeded" }, { id: "re_2", amount: 2000, status: "succeeded" }] } }), deps);
    expect(insertRefund).toHaveBeenCalledTimes(2);
    expect(insertRefund).toHaveBeenLastCalledWith(expect.objectContaining({ provider_refund_id: "re_2", amount: 2000, currency: "USD" }));
    expect(deps.markPaymentRefunded).toHaveBeenCalledWith("payment-1", false);
    expect(deps.markOrderRefunded).not.toHaveBeenCalled();
  });

  it("fetches refunds from Stripe by id when the event does not list them", async () => {
    const deps = dependencies({ listChargeRefunds: vi.fn(async () => [{ id: "re_1", amount: 2000, status: "succeeded" }, { id: "re_2", amount: 3000, status: "succeeded" }]) });
    await processWebhookEvent(refund({ amount_refunded: 5000 }), deps);
    expect(deps.listChargeRefunds).toHaveBeenCalledWith("ch_1");
    expect(deps.insertRefund).toHaveBeenCalledTimes(2);
    expect(deps.insertRefund).toHaveBeenLastCalledWith(expect.objectContaining({ provider_refund_id: "re_2", amount: 3000 }));
    expect(deps.markPaymentRefunded).toHaveBeenCalledWith("payment-1", true);
    expect(deps.markOrderRefunded).toHaveBeenCalledWith("order-1");
  });

  it("asks Stripe to retry when its refund list lags the charge total", async () => {
    const deps = dependencies({ listChargeRefunds: vi.fn(async () => [{ id: "re_1", amount: 1000, status: "succeeded" }]) });
    await expect(processWebhookEvent(refund({ amount_refunded: 2000 }), deps)).rejects.toBeInstanceOf(WebhookPersistenceError);
    expect(deps.insertRefund).not.toHaveBeenCalled();
  });

  it("sends refunds in an unexpected currency to review", async () => {
    const deps = dependencies();
    expect((await processWebhookEvent(refund({ amount_refunded: 5000, currency: "eur" }), deps)).body).toMatchObject({ review: true });
    expect(deps.insertRefund).not.toHaveBeenCalled();
  });
});
