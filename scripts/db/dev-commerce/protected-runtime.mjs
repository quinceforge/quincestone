// A local Supabase stack, two built Next servers and synthetic identities only.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import { chromium } from "/tmp/qs-browser/node_modules/playwright/index.mjs";

const requireAdmin = createRequire(new URL("../../../apps/admin/package.json", import.meta.url));
const { createServerClient } = requireAdmin("@supabase/ssr");
const { createClient } = requireAdmin("@supabase/supabase-js");
const api = "http://127.0.0.1:54321";
const origin = "http://127.0.0.1:4111";
const shop = "http://127.0.0.1:4110";
const bucket = "commerce-product-media-private";
const out = "commerce-protected";
const uuid = /^[0-9a-f-]{36}$/;
const fetchLocal = globalThis.fetch;
const evidence = "Synthetic image verified in disposable storage";
const checks = [];
function record(label) {
  checks.push(label);
  console.log(label);
}

async function ready(url) {
  for (let i = 0; i < 40; i++) {
    if (await fetchLocal(url).then(r => r.ok).catch(() => false)) return;
    await pause(500);
  }
  throw new Error("Local server not ready: " + url);
}

export async function start(query) {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, api);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.ok(key && service && key !== service);
  const db = createClient(api, service, { global: { fetch: fetchLocal }, auth: { persistSession: false, autoRefreshToken: false } });
  await Promise.all([ready(origin + "/commerce"), ready(shop)]);
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  async function identity(role) {
    const email = "qs021-" + role + "@example.invalid";
    const password = randomBytes(24).toString("hex");
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ok(!error, "Local Auth creation failed: " + error?.code);
    const id = data.user.id;
    assert.match(id, uuid);
    if (role === "operator" || role === "admin") {
      query(`insert into public.platform_admins(user_id,role,active) values ('${id}','${role}',true)`);
    }
    const cookies = new Map();
    const scoped = createServerClient(api, key, { global: { fetch: fetchLocal }, cookies: {
      getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
      setAll: list => list.forEach(c => cookies.set(c.name, c.value)),
    }});
    const result = await scoped.auth.signInWithPassword({ email, password });
    assert.ok(!result.error && result.data.user.id === id, "Local Auth sign-in failed");
    const context = await browser.newContext({ reducedMotion:"reduce" });
    await context.addCookies([...cookies].map(([name, value]) => ({ name, value, url: origin })));
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      return [origin, api].includes(url.origin) ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", () => errors.push(role + " browser error"));
    return { id, page, token: result.data.session.access_token, scoped };
  }
  const buyer = await identity("customer");
  const writer = await identity("operator");
  const manager = await identity("admin");
  const user = buyer.page, op = writer.page, admin = manager.page;
  await user.goto(origin + "/commerce");
  await user.getByText("Platform operations authority is not enabled for this identity.").waitFor();
  await op.goto(origin + "/commerce");
  await admin.goto(origin + "/commerce");
  for (const page of [op, admin]) await page.getByText("Create private draft").waitFor();
  record("Three local Auth sessions verified. Ordinary customer denied commerce authority.");

  async function capture(page, name) {
    await page.screenshot({ path: out + "/" + name + ".png", animations:"disabled" });
  }
  async function create(slug) {
    await op.getByText("Create private draft").click();
    const form = op.locator("form.draft-form");
    await form.locator('[name="name"]').fill("CI sample");
    await form.locator('[name="slug"]').fill(slug);
    await form.locator('[name="collection"]').selectOption("work");
    await form.locator('[name="headline"]').fill("CI draft");
    await form.locator('[name="description"]').fill(evidence);
    await form.getByRole("button").click();
    await op.waitForURL(/\/commerce\/products\/[0-9a-f-]{36}$/);
    const id = op.url().split("/").pop();
    assert.match(id, uuid);
    await op.getByText(/Manage product/).click();
    await op.getByText("Save private content").waitFor();
    assert.equal(await op.getByText("Record review decision").count(), 0);
    await admin.goto(op.url());
    await admin.getByText("Record review decision").waitFor();
    assert.equal(await admin.getByText("Publish approved product").count(), 0);
    await capture(op, "operator-draft");
    record("Operator created and opened private draft. Review controls limited to administrator.");
    return id;
  }

  async function upload(id) {
    await op.goto(origin + "/commerce/media");
    const form = op.locator("form.commerce-media-upload");
    const buffer = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
    await form.locator('[name="productId"]').selectOption(id);
    await form.locator('[name="alt"]').fill("Synthetic test image");
    await form.locator('[name="files"]').setInputFiles({ name:"sample.png",mimeType:"image/png",buffer });
    await form.getByRole("button", { name:"Upload private images", exact:true }).click();
    const image = op.locator('img[src^="/api/media-preview/"]').first();
    await image.waitFor({ state:"attached" });
    const src = await image.getAttribute("src");
    const media = src.split("/").pop();
    assert.match(media, uuid);
    assert.equal(await op.locator('select[name="decision"]').count(), 0);
    const preview = await op.request.get(origin + src);
    assert.equal(preview.status(), 200);
    assert.ok((await preview.body()).equals(buffer));
    assert.equal((await user.request.get(origin + src)).status(), 404);
    record("Admin preview returned exact bytes to operator and HTTP 404 to customer.");
    const path = "private/" + id + "/" + media + ".png";
    for (const account of [buyer, writer, manager]) {
      const response = await account.scoped.storage.from(bucket).download(path);
      assert.ok(response.error && !response.data, "Private storage readable directly");
    }
    const stored = await db.storage.from(bucket).download(path);
    assert.ok(stored.data && Buffer.from(await stored.data.arrayBuffer()).equals(buffer));
    const previewPath = origin + "/commerce/products/" + id + "/preview";
    await op.goto(previewPath);
    await op.getByRole("heading", { name:"CI private preview" }).waitFor();
    await op.locator('img[src="' + src + '"]').waitFor();
    await capture(op, "private-preview");
    const denied = await user.request.get(previewPath);
    assert.ok([200, 404].includes(denied.status()));
    const deniedHtml = await denied.text();
    // A streamed Next.js notFound response can have already sent HTTP 200.
    assert.ok(denied.status() === 404 || deniedHtml.includes("NEXT_HTTP_ERROR_FALLBACK;404"));
    assert.ok(!deniedHtml.includes("CI private preview") && !deniedHtml.includes(media));
    await visible(media, false);
    record("Verified private upload, stored bytes, authorized preview and denied direct reads.");
    return media;
  }

  async function visible(media, allowed) {
    const result = await fetchLocal(shop + "/api/catalog-media/" + media);
    assert.equal(result.status, allowed ? 200 : 404, "Unexpected Shop media visibility");
    record("Shop media response " + result.status);
    if (allowed) {
      assert.equal(result.headers.get("content-type"), "image/png");
      assert.match(result.headers.get("cache-control"), /no-store/);
      assert.ok((await result.arrayBuffer()).byteLength > 0);
    }
  }
  async function decide(media, decision) {
    await admin.goto(origin + "/commerce/media");
    const row = admin.locator("article").filter({ has: admin.locator('img[src="/api/media-preview/' + media + '"]') });
    await row.locator('[name="decision"]').selectOption(decision);
    await row.locator('[name="evidence"]').fill(evidence);
    await row.getByText("Record decision").click();
    await row.getByText(decision === "approve" ? /verification VERIFIED/ : /publication RESTRICTED/).waitFor();
    await capture(admin, decision);
    record("Administrator recorded media decision " + decision);
  }
  async function publish(id) {
    await admin.goto(origin + "/commerce/products/" + id + "/manage");
    await admin.locator('[name="confirm"]').check();
    await capture(admin, "administrator-ready");
    await admin.getByText("Publish approved product").click();
    await admin.getByText("Editing unavailable").waitFor();
    record("Administrator published through the gated product form.");
  }
  async function finish() {
    await browser.close();
    assert.deepEqual(errors, []);
    // Do not persist browser/network-derived strings in the CI evidence artifact.
    // Detailed check labels remain visible in the Actions log via record().
    // The workflow artifact is intentionally a fixed, non-sensitive completion marker.
    await writeFile(out + "/checks.json", '{\n  "environment": "isolated Supabase and Next.js, simulated Stripe",\n  "result": "completed"\n}\n');
  }
  return { create, upload, decide, visible, publish, finish, service, key,
    operator:writer.token, admin:manager.token, ordinary:buyer.token, reviewer:manager.id };
}
