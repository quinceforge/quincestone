import { describe, expect, it, vi } from "vitest";
import { DuplicateError, PersistenceError, StripeError, checkoutPublicOrigin, processCheckout, realDependencies, type CheckoutDependencies } from "../api/commerce-checkout";

const attemptId = "11111111-1111-4111-8111-111111111111";
const variantId = "22222222-2222-4222-8222-222222222222";
const product = { lifecycle_status: "active", merchandising_status: "published", publication_state: "published", name: "Trusted product" };
const request = { checkoutAttemptId: attemptId, email: "buyer@example.com", items: [{ variantId, quantity: 2 }] };
type Session = Awaited<ReturnType<CheckoutDependencies["createStripeSession"]>>;
function sessionFixture(overrides: Partial<Session> = {}): Session {
  return { id: "cs_test_1", url: "https://checkout.stripe.test/session", status: "open", object: "checkout.session", mode: "payment", amount_total: 5000, currency: "usd", client_reference_id: "order-1", metadata: { order_id: "order-1", checkout_attempt_id: attemptId }, ...overrides };
}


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
    createStripeSession: vi.fn(async () => sessionFixture()),
    retrieveStripeSession: vi.fn(async () => sessionFixture()),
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
    expect(params.get("payment_intent_data[metadata][order_id]")).toBe("order-1");
    expect(params.get("payment_intent_data[metadata][checkout_attempt_id]")).toBe(attemptId);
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

  it("rejects insufficient tracked inventory", async () => {
    const deps = dependencies({ loadInventory: vi.fn(async () => 1) });
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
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
      createStripeSession: vi.fn(async (_params, key) => { keys.push(key); return sessionFixture({ id: "cs_test_same", url: "https://checkout.stripe.test/same" }); }),
      retrieveStripeSession: vi.fn(async () => sessionFixture({ id: "cs_test_same", url: "https://checkout.stripe.test/same" })),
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

describe("checkout input and monetary boundaries", () => {
  it.each([null, "null", "[]", "42", "{"] )("rejects malformed body %p before persistence", async (body) => {
    const deps = dependencies();
    expect((await processCheckout(body, "https://shop.example", deps)).status).toBe(400);
    expect(deps.insertOrder).not.toHaveBeenCalled();
  });
  it.each([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1])("rejects unsafe totals for price %p", async (price) => {
    const deps = dependencies({loadVariants: vi.fn(async () => [{id:variantId,sku:"SKU",price_amount:price,currency:"USD",status:"active",inventory_policy:"tracked",commerce_products:product}])});
    expect((await processCheckout(request,"https://shop.example",deps)).status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });
});

// Synthetic PostgREST adapter models the one statement's null filter and the
// fallback read. No credentials, provider request, or hosted database involved.
function sessionBindingFixture(initial: string | null, options: { updateError?: boolean; readError?: boolean; missing?: boolean } = {}) {
  const state = { session: initial, writes: 0 };
  const update = vi.fn((value: Record<string, unknown>) => {
    const filters: Record<string, unknown> = {};
    const query = {
      eq(column: string, expected: unknown) { filters[column] = expected; return this; },
      is(column: string, expected: unknown) { filters[column] = expected; return this; },
      select() { return this; },
      maybeSingle: vi.fn(async () => {
        if (options.updateError) return { data: null, error: { message: "private update details" } };
        expect(filters).toEqual({ id: "payment-1", provider: "stripe", provider_checkout_session_id: null });
        if (options.missing || state.session !== null) return { data: null, error: null };
        state.session = value.provider_checkout_session_id as string;
        state.writes++;
        return { data: { id: "payment-1", provider_checkout_session_id: state.session }, error: null };
      }),
    };
    return query;
  });
  const select = vi.fn(() => {
    const filters: Record<string, unknown> = {};
    const query = {
      eq(column: string, expected: unknown) { filters[column] = expected; return this; },
      maybeSingle: vi.fn(async () => {
        expect(filters).toEqual({ id: "payment-1", provider: "stripe" });
        if (options.readError) return { data: null, error: { message: "private read details" } };
        return { data: options.missing ? null : { id: "payment-1", provider_checkout_session_id: state.session }, error: null };
      }),
    };
    return query;
  });
  const supabase = { from: vi.fn((table: string) => { expect(table).toBe("commerce_payments"); return { update, select }; }) };
  return { state, update, select, deps: realDependencies(supabase, "synthetic-only") };
}

describe("immutable Stripe Session handoff", () => {
  const invalidSessions: Partial<Session>[] = [
    { id: "" }, { object: "payment_intent" }, { mode: "subscription" },
    { amount_total: 1 }, { currency: "eur" }, { client_reference_id: "other-order" },
    { metadata: null }, { metadata: { order_id: "other-order", checkout_attempt_id: attemptId } },
    { metadata: { order_id: "order-1", checkout_attempt_id: "other-attempt" } },
    { status: null }, { status: "unknown" }, { url: null }, { url: "http://checkout.stripe.test/session" },
    { url: "https://user:pass@checkout.stripe.test/session" }, { url: "https:checkout.stripe.test" },
  ];
  it.each(invalidSessions)("fails closed before binding unverified provider data %j", async (overrides) => {
    const deps = dependencies({ createStripeSession: vi.fn(async () => sessionFixture(overrides)) });
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(result.status).toBe(502);
    expect(result.body).not.toHaveProperty("checkoutUrl");
    expect(deps.recordSession).not.toHaveBeenCalled();
  });

  it("does not return a different Session on retrieval", async () => {
    const deps = dependencies();
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(200);
    vi.mocked(deps.insertOrder).mockRejectedValueOnce(new DuplicateError("duplicate"));
    vi.mocked(deps.insertPayment).mockRejectedValueOnce(new DuplicateError("duplicate"));
    vi.mocked(deps.retrieveStripeSession).mockResolvedValueOnce(sessionFixture({ id: "cs_test_different" }));
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(result.status).toBe(502);
    expect(result.body).not.toHaveProperty("checkoutUrl");
    expect(deps.createStripeSession).toHaveBeenCalledTimes(1);
    expect(deps.recordSession).toHaveBeenCalledTimes(1);
  });

  it.each(["complete", "expired"])("binds a matching but %s Session without redirecting or recreating", async (status) => {
    const closed = sessionFixture({ status, url: null });
    const deps = dependencies({ createStripeSession: vi.fn(async () => closed), retrieveStripeSession: vi.fn(async () => closed) });
    const first = await processCheckout(request, "https://shop.example", deps);
    expect(first.status).toBe(409);
    expect(first.body).not.toHaveProperty("checkoutUrl");
    expect(deps.recordSession).toHaveBeenCalledWith("payment-1", "cs_test_1");
    vi.mocked(deps.insertOrder).mockRejectedValueOnce(new DuplicateError("duplicate"));
    vi.mocked(deps.insertPayment).mockRejectedValueOnce(new DuplicateError("duplicate"));
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
    expect(deps.createStripeSession).toHaveBeenCalledTimes(1);
    expect(deps.retrieveStripeSession).toHaveBeenCalledWith("cs_test_1");
  });

  it("binds a null payment session and accepts the same concurrent retry without a second write", async () => {
    const { deps, state } = sessionBindingFixture(null);
    await Promise.all([deps.recordSession("payment-1", "cs_test_1"), deps.recordSession("payment-1", "cs_test_1")]);
    expect(state).toEqual({ session: "cs_test_1", writes: 1 });
  });

  it("fails closed if a different Session was already bound by a webhook or retry", async () => {
    const fixture = sessionBindingFixture("cs_test_prior");
    const deps = dependencies({ recordSession: fixture.deps.recordSession });
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(result.status).toBe(503);
    expect(result.body).not.toHaveProperty("checkoutUrl");
    expect(fixture.state).toEqual({ session: "cs_test_prior", writes: 0 });
  });

  it("accepts exactly one of two contradictory concurrent bindings", async () => {
    const fixture = sessionBindingFixture(null);
    const outcomes = await Promise.allSettled([
      fixture.deps.recordSession("payment-1", "cs_test_first"),
      fixture.deps.recordSession("payment-1", "cs_test_second"),
    ]);
    expect(outcomes.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(fixture.state).toEqual({ session: "cs_test_first", writes: 1 });
  });

  it.each([{ updateError: true }, { readError: true }, { missing: true }])("rejects ambiguous persistence %j", async (options) => {
    const fixture = sessionBindingFixture("cs_test_1", options);
    await expect(fixture.deps.recordSession("payment-1", "cs_test_1")).rejects.toBeInstanceOf(PersistenceError);
    expect(fixture.state.writes).toBe(0);
  });
});
