import { describe, expect, it, vi } from "vitest";
import { DuplicateError, PersistenceError, StripeError, checkoutPublicOrigin, processCheckout, realDependencies, type CheckoutDependencies } from "../api/commerce-checkout";

const attemptId = "11111111-1111-4111-8111-111111111111";
const variantId = "22222222-2222-4222-8222-222222222222";
const product = { lifecycle_status: "active", merchandising_status: "published", publication_state: "published", name: "Trusted product" };
const request = { shippingAddress: { name: "Buyer", line1: "Test street", city: "Lagos", country: "NG" }, checkoutAttemptId: attemptId, email: "buyer@example.com", items: [{ variantId, quantity: 2 }] };

function dependencies(overrides: Partial<CheckoutDependencies> = {}) {
  let order: Awaited<ReturnType<CheckoutDependencies["insertOrder"]>> | undefined;
  let payment: Awaited<ReturnType<CheckoutDependencies["insertPayment"]>> | undefined;
  const deps: CheckoutDependencies = {
    reconciliationReady: vi.fn(async () => true),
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
    expect(params.get("client_reference_id")).toBe("order-1");
    expect(params.get("metadata[order_id]")).toBe("order-1");
    expect(params.get("metadata[checkout_attempt_id]")).toBe(attemptId);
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

  it.each(["null", "[]", "true", "123", "not json", ""])("rejects malformed or non-object serialized body %p", async (body) => {
    const deps = dependencies();
    expect((await processCheckout(body, "https://shop.example", deps)).status).toBe(400);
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
      retrieveStripeSession: vi.fn(async (id:string) => ({id,url:"https://checkout.stripe.test/same",status:"open"})),
      recordSession: vi.fn(async (_id, sessionId) => { if (!savedPayment) throw new PersistenceError("missing payment"); savedPayment.provider_checkout_session_id = sessionId; }),
    });
    const [first, second] = await Promise.all([processCheckout(request, "https://shop.example", deps), processCheckout(request, "https://shop.example", deps)]);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(new Set(keys).size).toBe(1);
    expect(first.body.checkoutUrl).toBe(second.body.checkoutUrl);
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


describe("checkout payment session binding", () => {
  function paymentStore(initial: string | null | undefined, failure?: "update" | "read") {
    let binding = initial;
    const writes: string[] = [];
    const read = vi.fn(async () => ({
      data: binding === undefined ? null : { provider_checkout_session_id: binding },
      error: failure === "read" ? { message: "read failed" } : null,
    }));
    const update = vi.fn((value: { provider_checkout_session_id: string }) => ({
      eq: (column: string, id: string) => {
        expect([column, id]).toEqual(["id", "payment-1"]);
        return {
          is: (field: string, condition: null) => {
            expect([field, condition]).toEqual(["provider_checkout_session_id", null]);
            return {
              select: (fields: string) => {
                expect(fields).toBe("id");
                return { maybeSingle: async () => {
                  if (failure === "update") return { data: null, error: { message: "update failed" } };
                  if (binding !== null) return { data: null, error: null };
                  binding = value.provider_checkout_session_id;
                  writes.push(binding);
                  return { data: { id: "payment-1" }, error: null };
                } };
              },
            };
          },
        };
      },
    }));
    const supabase = {
      from: (table: string) => {
        expect(table).toBe("commerce_payments");
        return {
          update,
          select: (fields: string) => {
            expect(fields).toBe("provider_checkout_session_id");
            return { eq: (column: string, id: string) => {
              expect([column, id]).toEqual(["id", "payment-1"]);
              return { maybeSingle: read };
            } };
          },
        };
      },
    };
    return { deps: realDependencies(supabase, "unused-test-key"), writes, read, binding: () => binding };
  }

  it("binds an unbound payment exactly once and accepts an identical retry", async () => {
    const store = paymentStore(null);
    await store.deps.recordSession("payment-1", "cs_test_first");
    await store.deps.recordSession("payment-1", "cs_test_first");
    expect(store.writes).toEqual(["cs_test_first"]);
    expect(store.binding()).toBe("cs_test_first");
    expect(store.read).toHaveBeenCalledTimes(1);
  });

  it("does not replace an established binding or expose the conflicting checkout URL", async () => {
    const store = paymentStore("cs_test_webhook");
    const deps = dependencies({ recordSession: store.deps.recordSession });
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(result.status).toBe(503);
    expect(result.body).not.toHaveProperty("checkoutUrl");
    expect(store.binding()).toBe("cs_test_webhook");
    expect(store.writes).toEqual([]);
  });

  it("allows only one binding when different sessions race", async () => {
    const store = paymentStore(null);
    const results = await Promise.allSettled([
      store.deps.recordSession("payment-1", "cs_test_one"),
      store.deps.recordSession("payment-1", "cs_test_two"),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(store.writes).toHaveLength(1);
    expect(store.binding()).toBe(store.writes[0]);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status === "rejected" ? rejected.reason : undefined).toBeInstanceOf(PersistenceError);
  });

  it("rejects a missing payment instead of treating zero updated rows as success", async () => {
    const store = paymentStore(undefined);
    await expect(store.deps.recordSession("payment-1", "cs_test_first")).rejects.toBeInstanceOf(PersistenceError);
    expect(store.writes).toEqual([]);
  });

  it.each(["update", "read"] as const)("fails closed after a %s error", async (failure) => {
    const store = paymentStore("cs_test_first", failure);
    await expect(store.deps.recordSession("payment-1", "cs_test_first")).rejects.toBeInstanceOf(PersistenceError);
    expect(store.writes).toEqual([]);
  });
});

it("requires renewed review when the displayed price or currency has changed", async () => {
  for (const change of [{expectedSubtotal: 4999}, {expectedCurrency: "EUR"}]) {
    const deps = dependencies();
    const response = await processCheckout({...request,...change}, "https://shop.example", deps);
    expect(response.status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  }
});

describe("checkout prerequisites", () => {
  it.each([null, 0, 1, NaN, Infinity, 2.5])("requires verified supplier inventory, received %s", async available => {
    const deps = dependencies({loadInventory: vi.fn(async () => available)});
    vi.mocked(deps.loadVariants).mockResolvedValueOnce([{ id: variantId, sku: "SKU", price_amount: 2500, currency: "USD", status: "active", inventory_policy: "supplier", commerce_products: product }]);
    expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
    expect(deps.insertOrder).not.toHaveBeenCalled();
    expect(deps.createStripeSession).not.toHaveBeenCalled();
  });

  it.each([{}, {...request.shippingAddress, city:"  "}, {...request.shippingAddress,country:"Nigeria"}])("requires usable delivery information", async shippingAddress => {
    const deps = dependencies();
    expect((await processCheckout({...request,shippingAddress}, "https://shop.example", deps)).status).toBe(400);
    expect(deps.insertOrder).not.toHaveBeenCalled();
  });

  it.each(["unavailable","offline"])("makes no writes if reconciliation is %s", async state => {
    const deps = dependencies({reconciliationReady:async () => {
      if(state==="offline") throw new Error("network unavailable");
      return false;
    }});
    const result = await processCheckout(request, "https://shop.example", deps);
    expect(result.status).toBe(503);
    expect(result.body.code).toBe("checkout_unavailable");
    for(const write of [deps.insertOrder,deps.upsertItems,deps.insertPayment,deps.createStripeSession,deps.recordSession]) expect(write).not.toHaveBeenCalled();
  });

  it("requires webhook configuration and an explicit true response from the database", async () => {
    const rpc = vi.fn();
    const deps = realDependencies({rpc}, "test");
    try {
      vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
      expect(await deps.reconciliationReady()).toBe(false);
      expect(rpc).not.toHaveBeenCalled();
      vi.stubEnv("STRIPE_WEBHOOK_SECRET", "isolated-fixture");
      for(const data of [false,null,"true",true]){
        rpc.mockResolvedValueOnce({data,error:null});
        expect(await deps.reconciliationReady()).toBe(data===true);
      }
      rpc.mockResolvedValueOnce({data:true,error:{code:"PGRST202"}});
      expect(await deps.reconciliationReady()).toBe(false);
      expect(rpc).toHaveBeenCalledWith("shop_payment_processing_ready");
    } finally { vi.unstubAllEnvs(); }
  });
});

it("blocks non-USD CJ prices before order creation", async () => {
  const deps = dependencies({ loadVariants: vi.fn(async () => [{
    id: variantId, sku: "CJ-123", price_amount: 2500, currency: "EUR",
    status: "active", inventory_policy: "tracked", commerce_products: product,
  }]) });
  expect((await processCheckout(request, "https://shop.example", deps)).status).toBe(409);
  expect(deps.insertOrder).not.toHaveBeenCalled();
});

it("never returns receipt material in the checkout JSON",async()=>{
  const issueReceipt=vi.fn();
  const deps=dependencies({issueReceipt});
  const result=await processCheckout(request,"https://shop.example",deps);
  expect(result.status).toBe(200);
  expect(issueReceipt).toHaveBeenCalledWith(42,expect.stringMatching(/^[a-f0-9]{64}$/));
  expect(JSON.stringify(result.body)).not.toContain(issueReceipt.mock.calls[0][1]);
});

it("does not issue a receipt or create an order for an unverified destination",async()=>{
  const issueReceipt=vi.fn();
  const deps=dependencies({issueReceipt,loadVariants:vi.fn(async()=>[{
    id:variantId,sku:"CJ-test",price_amount:2500,currency:"USD",status:"active",inventory_policy:"tracked",commerce_products:product,
  }])});
  for(const [state,postal_code,code] of [["MA","2108","delivery_address"],["","02108","delivery_address"],["MA","02108","delivery_review"]]){
    const answer=await processCheckout({...request,shippingAddress:{...request.shippingAddress,country:"US",state,postal_code}},"https://shop.example",deps);
    expect(answer.body.code).toBe(code);
  }
  const result=await processCheckout({...request,shippingAddress:{...request.shippingAddress,postal_code:"12345"}},"https://shop.example",deps);
  expect(result.body.code).toBe("delivery_review");
  expect(deps.insertOrder).not.toHaveBeenCalled();
  expect(issueReceipt).not.toHaveBeenCalled();
});

it("does not issue a receipt for a different Stripe session on retry",async()=>{
  const issueReceipt=vi.fn();
  const deps=dependencies({issueReceipt,insertPayment:async()=>({id:"payment",provider_checkout_session_id:"cs_test_bound"}),
    retrieveStripeSession:async()=>({id:"cs_test_other",url:"https://checkout.stripe.com/c/pay/test",status:"open"})});
  expect((await processCheckout(request,"https://shop.example",deps)).status).toBe(502);
  expect(issueReceipt).not.toHaveBeenCalled();
});

it("uses a test Checkout Session only with a test key and rejects redirects",async()=>{
  const send=vi.fn(async()=>Response.json({id:"cs_test_example",livemode:false,url:"https://checkout.stripe.com/c/pay/cs_test_example#test"}));
  vi.stubGlobal("fetch",send);
  try {
    const stripe=realDependencies({},"sk_test_example");
    const params=new URLSearchParams({mode:"payment"});
    expect((await stripe.createStripeSession(params,"attempt")).id).toBe("cs_test_example");
    expect(send).toHaveBeenCalledWith("https://api.stripe.com/v1/checkout/sessions",expect.objectContaining({redirect:"error",cache:"no-store"}));
    await expect(realDependencies({},"invalid").createStripeSession(params,"bad-key")).rejects.toThrow(StripeError);
    expect(send).toHaveBeenCalledTimes(1);
    const hosted="https://checkout.stripe.com/g/pay/cs_test_example#test";
    send.mockResolvedValueOnce(Response.json({id:"cs_test_example",livemode:false,url:hosted}));
    expect((await stripe.createStripeSession(params,"sandbox")).url).toBe(hosted);
    for (const url of [
      hosted.replace("cs_test_example","cs_test_other"),
      hosted.replace("#test","/extra"),
      hosted.replace("/g/","/x/"),
      hosted.replace("stripe.com","stripe.com.invalid"),
    ]) {
      send.mockResolvedValueOnce(Response.json({id:"cs_test_example",livemode:false,url}));
      await expect(stripe.createStripeSession(params,"unexpected")).rejects.toThrow(StripeError);
    }
    send.mockResolvedValueOnce(Response.json({id:"cs_test_example",livemode:false,url:"https://checkout.stripe.com/c/pay/cs_test_different"}));
    await expect(stripe.createStripeSession(params,"wrong-id")).rejects.toThrow(StripeError);
    send.mockResolvedValueOnce(Response.json({id:"cs_live_example",livemode:true,url:"https://checkout.stripe.com/c/pay/cs_live_example"}));
    await expect(stripe.createStripeSession(params,"other")).rejects.toThrow(StripeError);
    send.mockResolvedValueOnce(Response.json({id:"cs_test_example",url:"https://example.invalid"}));
    await expect(stripe.createStripeSession(params,"other")).rejects.toThrow(StripeError);
  } finally {vi.unstubAllGlobals();}
});

it.each([0,-1,1.5,Number.MAX_SAFE_INTEGER])("withholds checkout for invalid persisted order number %s",async number=>{
  const deps=dependencies();
  const insert=deps.insertOrder;
  deps.insertOrder=async row=>({...await insert(row),order_number:number});
  expect((await processCheckout(request,"https://shop.example",deps)).status).toBe(503);
  expect(deps.createStripeSession).not.toHaveBeenCalled();
});
