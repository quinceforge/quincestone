import { describe, expect, it, vi } from "vitest";
import { DuplicateError, PersistenceError, StripeError, checkoutPublicOrigin, processCheckout, realDependencies, type CheckoutDependencies } from "../api/commerce-checkout";

const attemptId = "11111111-1111-4111-8111-111111111111";
const variantId = "22222222-2222-4222-8222-222222222222";
const product = { lifecycle_status: "active", merchandising_status: "published", publication_state: "published", name: "Trusted product" };
const request = { checkoutAttemptId: attemptId, email: "buyer@example.com", items: [{ variantId, quantity: 2 }] };

function dependencies(overrides: Partial<CheckoutDependencies> = {}) {
  let order: Awaited<ReturnType<CheckoutDependencies["insertOrder"]>> | undefined;
  let payment: Awaited<ReturnType<CheckoutDependencies["insertPayment"]>> | undefined;
  const deps: CheckoutDependencies = {
    loadVariants: vi.fn(async () => [{ id: variantId, sku: "SKU-1", price_amount: 2500, currency: "usd", status: "active", inventory_policy: "tracked", commerce_products: product }]),
    loadInventory: vi.fn(async () => 10),
    insertOrder: vi.fn(async (value) => (order = { id: "order-1", order_number: 42, total_amount: value.total_amount as number, currency: value.currency as string, status: "pending_payment", checkout_fingerprint: value.checkout_fingerprint as string })),
    findOrder: vi.fn(async () => order || null),
    upsertItems: vi.fn(async () => undefined),
    insertPayment: vi.fn(async () => (payment = { id: "payment-1", provider_checkout_session_id: null })),
    findPayment: vi.fn(async () => payment || null),
    recordSession: vi.fn(async (_id, sessionId) => { if (!payment) throw new PersistenceError("missing payment"); payment.provider_checkout_session_id = sessionId; }),
    createStripeSession: vi.fn(async () => ({ id: "cs_test_1", url: "https://checkout.stripe.test/session", status: "open" })),
    retrieveStripeSession: vi.fn(async () => ({ id: "cs_test_1", url: "https://checkout.stripe.test/session", status: "open" })),
    ...overrides,
  };
  return deps;
}

describe("commerce checkout", () => {
  it("creates a normal checkout from trusted catalog amounts", async () => {
    const deps = dependencies();
    const result = await processCheckout({ ...request, total: 1, unitPrice: 1, currency: "eur", paymentStatus: "paid" }, "https://shop.example", deps);
    expect(result.status).toBe(200);
    expect(deps.insertOrder).toHaveBeenCalledWith(expect.objectContaining({ total_amount: 5000, currency: "USD", status: "pending_payment" }));
    expect(deps.createStripeSession).toHaveBeenCalledWith(expect.any(URLSearchParams), expect.stringMatching(/^qs_checkout_11111111-.*_[0-9a-f]{64}$/));
    const params = vi.mocked(deps.createStripeSession).mock.calls[0][0];
    expect(params.get("line_items[0][price_data][unit_amount]")).toBe("2500");
    expect(params.get("metadata[order_id]")).toBe("order-1");
    expect(params.get("success_url")).toBe("https://shop.example/order/42?session_id={CHECKOUT_SESSION_ID}");
    expect(params.get("cancel_url")).toBe("https://shop.example/bag?checkout=cancelled");
  });

  it("reuses one order and Stripe Session for the same logical retry", async () => {
    const deps = dependencies();
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(200);
    vi.mocked(deps.insertOrder).mockRejectedValueOnce(new DuplicateError("duplicate"));
    vi.mocked(deps.insertPayment).mockRejectedValueOnce(new DuplicateError("duplicate"));
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(200);
    expect(deps.createStripeSession).toHaveBeenCalledTimes(1);
    expect(deps.retrieveStripeSession).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid or missing variant", async () => {
    const deps = dependencies({ loadVariants: vi.fn(async () => []) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
  });

  it("rejects unpublished or inactive catalog state", async () => {
    const deps = dependencies({ loadVariants: vi.fn(async () => [{ id: variantId, sku: "SKU", price_amount: 2500, currency: "USD", status: "active", inventory_policy: "tracked", commerce_products: { ...product, publication_state: "draft" } }]) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
  });

  it.each([0, -1, 1.5, 21, "2"])("rejects invalid quantity %p", async (quantity) => {
    const deps = dependencies();
    expect((await processCheckout({ ...request, items: [{ variantId, quantity }] }, "https://shop.example", deps)).status).toBe(400);
    expect(deps.loadVariants).not.toHaveBeenCalled();
  });

  it("rejects serialized null before catalog access", async () => {
    const deps = dependencies();
    expect((await processCheckout("null", "https://shop.example", deps)).status).toBe(400);
    expect(deps.loadVariants).not.toHaveBeenCalled();
  });

  it.each([null, 1, 2.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects insufficient or invalid stock %p", async (available) => {
    const deps = dependencies({ loadInventory: vi.fn(async () => available) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    expect(deps.insertPayment).not.toHaveBeenCalled();
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it.each([
    { currency: "U$D", price_amount: 2500 },
    { currency: "USD", price_amount: 1_073_741_824 },
  ])("rejects invalid currency or overflowing subtotal %p", async (amount) => {
    const deps = dependencies();
    const [variant] = await deps.loadVariants([variantId]);
    vi.mocked(deps.loadVariants).mockResolvedValue([{ ...variant, ...amount }]);
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    expect(deps.insertPayment).not.toHaveBeenCalled();
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it("checks combined duplicate quantities against stock", async () => {
    const deps = dependencies({ loadInventory: vi.fn(async () => 3) });
    const cart = { ...request, items: [...request.items, ...request.items] };
    expect((await processCheckout(cart, "https://shop.example", deps)).status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
  });

  it.each([null, 0, 1, 2.5, NaN, Infinity])("rejects supplier stock without verified availability %p", async (available) => {
    const deps = dependencies({ loadInventory: vi.fn(async () => available) });
    const [variant] = await deps.loadVariants([variantId]);
    vi.mocked(deps.loadVariants).mockResolvedValue([{ ...variant, inventory_policy: "supplier" }]);
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it("allows supplier checkout only with verified sufficient stock", async () => {
    const deps = dependencies({ loadInventory: vi.fn(async () => 2) });
    const [variant] = await deps.loadVariants([variantId]);
    vi.mocked(deps.loadVariants).mockResolvedValue([{ ...variant, inventory_policy: "supplier" }]);
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(200);
    expect(deps.loadInventory).toHaveBeenCalledWith(variantId);
  });

  it.each(["10", true, null, undefined])("does not coerce malformed inventory %p", async available => {
    const deps = realDependencies({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { available }, error: null }) }) }) }) }, "isolated-test");
    expect(await deps.loadInventory(variantId)).toBeNull();
  });

  it("canonicalizes UUID case before combining quantities or computing retry identity", async () => {
    const id = "abcdefab-2222-4222-8222-222222222222";
    const attempt = "abcdefab-1111-4111-8111-111111111111";
    const deps = dependencies({ loadInventory: vi.fn(async () => 3) });
    const [variant] = await deps.loadVariants([variantId]);
    vi.mocked(deps.loadVariants).mockResolvedValue([{ ...variant, id }]);
    const cart = { ...request, checkoutAttemptId: attempt.toUpperCase(), items: [{ variantId: id, quantity: 2 }, { variantId: id.toUpperCase(), quantity: 2 }] };
    expect((await processCheckout(cart, "https://shop.example", deps)).status).toBe(409);
    expect(deps.loadVariants).toHaveBeenLastCalledWith([id]);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    vi.mocked(deps.loadInventory).mockResolvedValue(4);
    expect((await processCheckout(cart, "https://shop.example", deps)).status).toBe(200);
    expect(deps.insertOrder).toHaveBeenCalledWith(expect.objectContaining({ checkout_attempt_id: attempt, total_amount: 10000 }));
    expect(deps.createStripeSession).toHaveBeenCalledWith(expect.any(URLSearchParams), expect.stringContaining(attempt));
  });

  it("allows exactly the available quantity", async () => {
    const deps = dependencies({ loadInventory: vi.fn(async () => 2) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(200);
  });

  it("handles order insert failure without creating Stripe state", async () => {
    const deps = dependencies({ insertOrder: vi.fn(async () => { throw new PersistenceError("db"); }) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(503);
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it("handles order-item persistence failure without creating Stripe state", async () => {
    const deps = dependencies({ upsertItems: vi.fn(async () => { throw new PersistenceError("db"); }) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(503);
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it("handles payment placeholder failure without creating Stripe state", async () => {
    const deps = dependencies({ insertPayment: vi.fn(async () => { throw new PersistenceError("db"); }) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(503);
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it("handles Stripe Session creation failure explicitly", async () => {
    const deps = dependencies({ createStripeSession: vi.fn(async () => { throw new StripeError("stripe"); }) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(502);
    expect(deps.recordSession).not.toHaveBeenCalled();
  });

  it("retains recoverable state and fails if Session persistence fails", async () => {
    const deps = dependencies({ recordSession: vi.fn(async () => { throw new PersistenceError("db"); }) });
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(result.status).toBe(503);
    expect(result.body).not.toHaveProperty("checkoutUrl");
    expect(deps.createStripeSession).toHaveBeenCalledTimes(1);
  });

  it("uses the same bounded Stripe key for concurrent duplicate attempts", async () => {
    let savedOrder: Awaited<ReturnType<CheckoutDependencies["insertOrder"]>> | undefined;
    let savedPayment: Awaited<ReturnType<CheckoutDependencies["insertPayment"]>> | undefined;
    const keys: string[] = [];
    const deps = dependencies({
      insertOrder: vi.fn(async (value) => { if (savedOrder) throw new DuplicateError("duplicate"); const created = { id: "order-1", order_number: 42, total_amount: Number(value.total_amount), currency: String(value.currency), status: "pending_payment", checkout_fingerprint: String(value.checkout_fingerprint) }; savedOrder = created; return created; }),
      findOrder: vi.fn(async () => savedOrder || null),
      insertPayment: vi.fn(async () => { if (savedPayment) throw new DuplicateError("duplicate"); savedPayment = { id: "payment-1", provider_checkout_session_id: null }; return savedPayment; }),
      findPayment: vi.fn(async () => savedPayment || null),
      createStripeSession: vi.fn(async (_params, key) => { keys.push(key); return { id: "cs_test_same", url: "https://checkout.stripe.test/same", status: "open" }; }),
      recordSession: vi.fn(async (_id, sessionId) => { if (!savedPayment) throw new PersistenceError("missing payment"); savedPayment.provider_checkout_session_id = sessionId; }),
    });
    const [first, second] = await Promise.all([processCheckout(request, "https://shop.example", deps), processCheckout(request, "https://shop.example", deps)]);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(new Set(keys).size).toBeLessThanOrEqual(1);
    expect(savedOrder?.id).toBe("order-1");
  });

  it("rejects a reused attempt when trusted commerce state changed", async () => {
    const deps = dependencies();
    await processCheckout(request, "https://shop.example", deps);
    vi.mocked(deps.insertOrder).mockRejectedValueOnce(new DuplicateError("duplicate"));
    vi.mocked(deps.loadVariants).mockResolvedValueOnce([{ id: variantId, sku: "SKU-1", price_amount: 3000, currency: "USD", status: "active", inventory_policy: "tracked", commerce_products: product }]);
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
  });

  it("does not expose internal persistence details", async () => {
    const deps = dependencies({ insertOrder: vi.fn(async () => { throw new PersistenceError("secret database detail"); }) });
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(JSON.stringify(result.body)).not.toContain("secret database detail");
  });

  it("uses only an explicitly configured HTTPS Shop origin", () => {
    expect(checkoutPublicOrigin({ SHOP_PUBLIC_URL: "https://shop.quincestone.com" })).toBe("https://shop.quincestone.com");
    expect(() => checkoutPublicOrigin({ SHOP_PUBLIC_URL: "http://shop.quincestone.com" })).toThrow();
    expect(() => checkoutPublicOrigin({ SHOP_PUBLIC_URL: "https://shop.quincestone.com/checkout" })).toThrow();
  });

  it("uses Vercel preview origin outside production and never trusts a request host", () => {
    expect(checkoutPublicOrigin({ VERCEL_ENV: "preview", VERCEL_URL: "preview.example.vercel.app" })).toBe("https://preview.example.vercel.app");
    expect(checkoutPublicOrigin({ VERCEL_ENV: "production", VERCEL_URL: "untrusted.example" })).toBe("https://shop.quincestone.com");
  });
});
