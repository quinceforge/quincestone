// QS-ONE-018. Disposable GitHub runner only. No hosted credentials or live payments.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID, randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { parseProductDraft } from "../../apps/admin/src/lib/product-draft.ts";
import { parseCatalogCommand, reviewGates } from "../../apps/admin/src/lib/catalog-command.ts";

const db = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const protectedRun = process.argv.includes("--protected");
const rest = protectedRun ? "http://127.0.0.1:54321" : "http://127.0.0.1:54180";
assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.env.DATABASE_URL, db);
const secret = process.env.PGRST_JWT_SECRET;
if (!protectedRun) assert.ok(secret && secret.length === 64);
const query = sql => execFileSync("psql", [db, "-XAtq", "-v", "ON_ERROR_STOP=1"],
  { input: sql, encoding: "utf8", timeout: 10000 }).trim();
if (!protectedRun) assert.equal(query("select current_user = 'postgres' and exists(select 1 from pg_roles where rolname='qs_ci_gateway')"), "t");

// Simulate local identity issuance for PostgREST only. Platform roles come from the database.
const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
function token(role, sub) {
  const raw = encode({ alg: "HS256", typ: "JWT" }) + "." +
    encode({ role, sub, exp: Math.floor(Date.now() / 1000) + 600 });
  return raw + "." + createHmac("sha256", secret).update(raw).digest("base64url");
}
const ui = protectedRun ? await (await import("./dev-commerce/protected-runtime.mjs")).start(query) : null;
const actor = randomUUID(), reviewer = ui?.reviewer ?? randomUUID(), customer = randomUUID();
const operator = ui?.operator ?? token("authenticated", actor), admin = ui?.admin ?? token("authenticated", reviewer);
const ordinary = ui?.ordinary ?? token("authenticated", customer), service = ui?.service ?? token("service_role");
const webhookKey = randomBytes(32).toString("hex");
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: rest, SUPABASE_URL: rest, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: ui?.key ?? token("anon"),
  SUPABASE_SERVICE_ROLE_KEY: service, SHOP_PUBLIC_URL: "https://shop.example.invalid",
  STRIPE_SECRET_KEY: "sk_test_qs018synthetic", STRIPE_WEBHOOK_SECRET: webhookKey,
});
if (!ui) query(`insert into auth.users(id) values ('${actor}'), ('${reviewer}'), ('${customer}');
  insert into public.platform_admins(user_id,role,active) values
  ('${actor}','operator',true), ('${reviewer}','admin',true);`);

// PostgREST listens without the hosted /rest/v1 prefix. Refuse all external traffic.
const localFetch = globalThis.fetch;
const session = { id: "cs_test_qs018", url: "https://checkout.stripe.com/c/pay/cs_test_qs018", status: "open", livemode: false };
let creates = 0, retrieves = 0, stripeForm;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin === "https://api.stripe.com") {
    if (url.pathname === "/v1/checkout/sessions" && init.method === "POST") {
      creates++;
      stripeForm = new URLSearchParams(init.body);
    } else {
      assert.equal(url.pathname, "/v1/checkout/sessions/" + session.id);
      assert.equal(init.method, "GET");
      retrieves++;
    }
    return Response.json(session);
  }
  assert.equal(url.origin, rest);
  assert.ok(url.pathname.startsWith("/rest/v1/"));
  if (!ui) url.pathname = url.pathname.slice("/rest/v1".length);
  const response = await localFetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(10000) });
  if (!response.ok && response.status !== 409) {
    const error = await response.clone().json().catch(() => ({}));
    console.log("Data API response", url.pathname, response.status, error.code);
  }
  return response;
};
const { default: checkout } = await import("../../apps/shop/api/commerce-checkout.ts");
const { default: webhook } = await import("../../apps/shop/api/commerce-webhook.ts");
const { readCatalog } = await import("../../apps/shop/api/commerce-catalog.ts");
function form(fields) {
  const data = new FormData();
  for (const [key,value] of Object.entries(fields)) data.set(key, value);
  return data;
}
async function api(jwt, path, args, expectedError) {
  const result = await localFetch(rest + (ui ? "/rest/v1/" : "/") + path, {
    redirect: "error", signal: AbortSignal.timeout(10000), headers: { ...(ui ? { apikey: jwt === service ? service : ui.key } : {}), authorization: "Bearer " + jwt, "content-type": "application/json" },
    method: args ? "POST" : "GET", body: args ? JSON.stringify(args) : undefined,
  });
  const data = await result.json();
  if (expectedError) {
    if (expectedError === "PT409") assert.equal(result.status, 409);
    assert.ok(!result.ok && data.code === expectedError, path + " expected " + expectedError + " got " + result.status + " " + data?.code);
    return;
  }
  assert.ok(result.ok, path + " " + result.status + " " + data?.code + " " + data?.message);
  return data;
}
const rpc = (jwt, name, args, error) => api(jwt, "rpc/" + name, args, error);
const sku = "QS018-TEST", slug = "qs018-browser-fixture", evidence = "Synthetic CI evidence QS018";
const draft = parseProductDraft(form({ name: "CI sample", description: evidence, headline: "CI draft",
  collection: "work", slug, sku: "", price: "", currency: "" }));
await rpc(ordinary, "commerce_create_product_draft", draft, "42501");
const id = ui ? await ui.create(slug) : await rpc(operator, "commerce_create_product_draft", draft);
assert.match(id, /^[0-9a-f-]{36}$/);
async function version() {
  const [product] = await api(service, "commerce_products?id=eq." + id + "&select=updated_at");
  return product.updated_at;
}
async function command(jwt, action, fields, error, at) {
  const parsed = parseCatalogCommand(form({ id, version: at ?? await version(), evidence, action, ...fields }));
  return rpc(jwt, parsed.name, parsed.args, error);
}
async function catalog() {
  const result = await readCatalog();
  assert.equal(result.status, 200);
  return result.body.products.filter(row => row.slug === slug);
}
assert.deepEqual(await catalog(), []);
const first = await version();
const edit = { name: "CI reviewed sample", description: evidence, headline: "CI private preview" };
assert.equal(await command(operator, "content", edit), true);
await command(operator, "content", edit, "PT409", first);
const variant = await command(operator, "variant", { variant: "", active: "yes", sku, price: "2500", currency: "USD" });
assert.match(variant, /^[0-9a-f-]{36}$/);
await command(admin, "publish", { confirm: "yes" }, "23514");
assert.equal(await command(operator, "supplier-record", { supplierName: "QS018 fixture", source: "CI" }), true);
const [supplier] = await api(service, "commerce_suppliers?name=eq.QS018%20fixture&select=id");
await command(operator, "supplier-approve", { supplier: supplier.id }, "42501");
assert.equal(await command(admin, "supplier-approve", { supplier: supplier.id }), true);
assert.equal(await command(operator, "supplier-select", { supplier: supplier.id, variant, supplierSku: sku,
  currency: "USD", cost: "1000" }), true);
console.log("Draft, stale edit, private catalog, publication denial and supplier roles verified");

// Supply stock in both modes. The protected run uploads through the Admin server action.
query(`insert into public.commerce_inventory(variant_id,on_hand) values ('${variant}', 3)
  on conflict (variant_id) do update set on_hand=3;`);
const media = ui ? await ui.upload(id) : randomUUID();
if (!ui) {
  const path = "private/" + id + "/" + media + ".png";
  query(`insert into storage.objects(bucket_id,name) values ('commerce-product-media-private','${path}');`);
  assert.equal(await rpc(operator, "commerce_record_private_media_batch", {
    target_product: id, expected_version: await version(), target_type: "product", target_alt: "CI sample", assets: [{ id:media, path }],
  }), true);
}
async function reviewMedia(jwt, decision, error) {
  return rpc(jwt, "commerce_review_private_media", { target_product:id, expected_version:await version(),
    target_media:media, target_decision:decision, evidence_note:evidence }, error);
}
await reviewMedia(operator, "approve", "42501");
if (ui) await ui.decide(media, "approve");
else assert.equal(await reviewMedia(admin, "approve"), true);
const [preview] = await api(service, "commerce_product_content?product_id=eq." + id + "&select=headline");
assert.equal(preview.headline, edit.headline);
for (const [gate] of reviewGates) assert.equal(await command(admin, "review", { gate, pass:"yes" }), true);
assert.equal(await rpc(operator, "commerce_product_ready_for_publication", { target_product:id }), true);
assert.deepEqual(await catalog(), []);
await command(operator, "publish", { confirm: "yes" }, "42501");
await command(admin, "publish", { confirm: "yes" }, "PT409", first);
const approved = await version();
if (ui) await ui.publish(id);
else assert.equal(await command(admin, "publish", { confirm: "yes" }, undefined, approved), true);
assert.equal(await command(admin, "publish", { confirm: "yes" }, undefined, approved), true);
assert.equal(query(`select count(*) from commerce_audit_events where resource_id='${id}' and action='product.published' and actor_user_id='${reviewer}'`), "1");
const [listed] = await catalog();
assert.equal(listed.variant_id, variant);
assert.equal(listed.price_amount, 2500);
assert.equal(listed.asset_url, "/api/catalog-media/" + media);
assert.equal(listed.collection, "work");
if (ui) await ui.visible(media, true);
console.log("Private preview data, 13 review gates, publication retry, audit and public catalog verified");

async function handle(handler, req, expected) {
  let status, body;
  const headers = new Map();
  const res = { status(value) { status = value; return this; }, json(value) { body = value; return value; }, setHeader(name, value) { headers.set(name.toLowerCase(), value); return this; } };
  await handler(req, res);
  assert.equal(status, expected, JSON.stringify(body));
  return body;
}
const attempt = randomUUID();
const purchase = { method: "POST", body: {
  email: "qs018@example.invalid", checkoutAttemptId: attempt, items: [{ variantId: variant, quantity: 2 }],
  total: 1, currency: "EUR", paymentStatus: "paid",
} };
await handle(checkout, purchase, 400);
purchase.body.shippingAddress = { name:"Local QA", line1:"Test street", city:"Lagos", country:"NG" };
await handle(checkout, {...purchase, body:{...purchase.body,items:[{variantId:variant,quantity:4}]}}, 409);
delete process.env.STRIPE_WEBHOOK_SECRET;
try {
  const blocked = await handle(checkout, purchase, 503);
  assert.equal(blocked.code,"checkout_unavailable");
} finally {
  process.env.STRIPE_WEBHOOK_SECRET = webhookKey;
}
assert.equal(query(`select count(*) from commerce_orders where checkout_attempt_id='${attempt}'`), "0");
assert.equal(creates,0);
console.log("Invalid delivery, unavailable stock and missing webhook denied before order creation");
const firstCheckout = await handle(checkout, purchase, 200);
assert.equal(firstCheckout.checkoutUrl, session.url);
assert.deepEqual(await handle(checkout, purchase, 200), firstCheckout);
assert.equal(creates, 1);
assert.equal(retrieves, 1);
const orderId = stripeForm.get("client_reference_id");
assert.match(orderId, /^[0-9a-f-]{36}$/);
assert.equal(stripeForm.get("metadata[order_id]"), orderId);
assert.equal(stripeForm.get("metadata[checkout_attempt_id]"), attempt);
assert.equal(stripeForm.get("line_items[0][price_data][unit_amount]"), "2500");
assert.equal(stripeForm.get("line_items[0][quantity]"), "2");
assert.equal(stripeForm.get("line_items[0][price_data][currency]"), "usd");
const state = () => query(`select o.status,p.status,p.verified,o.total_amount,o.currency,
  (select count(*) from commerce_fulfillments where order_id=o.id),
  (select count(*) from commerce_order_items where order_id=o.id)
  from commerce_orders o join commerce_payments p on p.order_id=o.id
  where o.checkout_attempt_id='${attempt}' and o.id='${orderId}'`);
const pending = "pending_payment|pending|f|5000|USD|0|1";
assert.equal(state(), pending);
console.log("Checkout persisted a pending order and server-calculated amount. Retry reused the session");

const timestamp = Math.floor(Date.now()/1000);
const event = { id: "evt_qs018_paid", object: "event", type: "checkout.session.completed",
  livemode: false, created: timestamp, pending_webhooks: 1, data: { object: {
    id: session.id, object: "checkout.session", payment_status: "paid", payment_intent: "pi_qs018",
    client_reference_id: orderId, mode: stripeForm.get("mode"), currency: "usd", amount_total: 5000,
    metadata: { order_id: orderId, checkout_attempt_id: attempt },
  } } };
function deliver(value, valid = true) {
  const payload = JSON.stringify(value);
  const signature = createHmac("sha256", webhookKey).update(timestamp + "." + payload).digest("hex");
  const req = Object.assign(Readable.from([Buffer.from(valid ? payload : payload + " ")]), {
    method: "POST", headers: { "stripe-signature": "t=" + timestamp + ",v1=" + signature },
  });
  return handle(webhook, req, valid ? 200 : 400);
}
await deliver(event, false);
assert.equal(state(), pending);
assert.equal(query("select count(*) from commerce_stripe_events where event_id='evt_qs018_paid'"), "0");
assert.deepEqual(await deliver(event), { received: true });
const paid = "fulfillment_required|succeeded|t|5000|USD|1|1";
assert.equal(state(), paid);
assert.equal((await deliver(event)).duplicate, true);
const altered = structuredClone(event);
altered.data.object.amount_total = 1;
assert.equal((await deliver(altered)).review, true);
assert.equal(state(), paid);
assert.equal(query("select processing_state,attempts from commerce_stripe_events where event_id='evt_qs018_paid'"), "processed|1");
assert.equal(query("select count(*) from commerce_payment_reviews where provider_event_id='evt_qs018_paid'"), "1");
await rpc(admin, "commerce_review_private_media", { target_product:id, expected_version:first,
  target_media:media, target_decision:"restrict", evidence_note:evidence }, "PT409");
assert.equal((await catalog())[0].media_id, media);
if (ui) await ui.decide(media, "restrict");
else assert.equal(await reviewMedia(admin, "restrict"), true);
const afterWithdrawal = await catalog();
assert.ok(afterWithdrawal.length > 0 && afterWithdrawal.every(row => row.media_id !== media && row.asset_url !== listed.asset_url));
assert.equal(state(), paid);
console.log("Invalid signature denied. Valid payment persisted. Duplicate and changed replay left exactly one fulfillment. Media withdrawn");

if (ui) {
  await ui.visible(media, false);
  await ui.finish();
  console.log("Restored instance passed authenticated browser, private Storage and simulated payment checks.");
}

function refund(suffix, amount, offset) {
  return { ...event, id:"evt_qs018_refund_"+suffix, type:"refund.created", created:timestamp+offset,
    data:{object:{id:"re_qs018_"+suffix,object:"refund",payment_intent:"pi_qs018",currency:"usd",amount,status:"succeeded"}} };
}
const refundState=()=>query(`select o.status,p.status,p.provider_amount_refunded,f.status
  from commerce_orders o join commerce_payments p on p.order_id=o.id
  join commerce_fulfillments f on f.order_id=o.id where o.id='${orderId}'`);
const partial=refund("partial",2000,1);
await deliver(partial);
assert.match(refundState(),/\|partially_refunded\|2000\|required$/);
assert.equal((await deliver(partial)).duplicate,true);
assert.match(refundState(),/\|partially_refunded\|2000\|required$/);
const balance=refund("balance",3000,2);
await deliver(balance);
assert.equal(refundState(),"refunded|refunded|5000|cancelled");
assert.equal((await deliver(balance)).duplicate,true);
assert.equal(refundState(),"refunded|refunded|5000|cancelled");
console.log("Signed partial and full refunds reconciled once. Unstarted fulfillment cancelled.");
