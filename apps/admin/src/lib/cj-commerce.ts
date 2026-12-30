/**
 * CJ provider boundary. Consumers must authorize the operator and assert the
 * exact Dev environment before instantiating this client. No live-order or
 * supplier-payment method is exposed. Prices are USD integer minor units.
 */
import { createHash } from "node:crypto";

const API_ROOT = "https://developers.cjdropshipping.com/api2.0/v1/";
const MAX_MINOR = 10_000_000;
type Obj = Record<string, unknown>;
type Transport = typeof fetch;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
function obj(v: unknown): Obj { if (!isObj(v)) throw new Error("Unexpected CJ response."); return v; }
function list(v: unknown): unknown[] { if (!Array.isArray(v)) throw new Error("Unexpected CJ list."); return v; }
function str(v: unknown, max = 200): string {
  if (typeof v !== "string" || !v.trim() || v.length > max || /[\u0000-\u001f\u007f]/.test(v)) throw new Error("Invalid CJ text.");
  return v.trim();
}
function identity(v: unknown): string {
  const s = str(v, 64);
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new Error("Invalid provider identity.");
  return s;
}
function country(v: unknown) {
  const s = str(v, 2);
  if (!/^[A-Z]{2}$/.test(s)) throw new Error("Choose a two-letter country code.");
  return s;
}
export function usdMinor(v: unknown): number {
  const raw = typeof v === "number" && Number.isFinite(v) ? String(v) : v;
  // CJ also lists exact cents with a trailing zero. Never round a fractional cent.
  const s = typeof raw === "string" && /^\d{1,6}\.\d{2}0$/.test(raw) ? raw.slice(0,-1) : raw;
  if (typeof s !== "string" || !/^\d{1,6}(\.\d{1,2})?$/.test(s)) throw new Error("CJ amount is not an exact USD amount.");
  const [whole, fraction = ""] = s.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount > MAX_MINOR) throw new Error("Amount exceeds limit.");
  return amount;
}
function integer(n: number, max: number, min = 0) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error("Invalid pricing input.");
  return n;
}
export function isCJDevEnabled(env: Record<string, string | undefined>) {
  // Only the already existing Quincestone Dev database may use the pilot.
  const devHost = "izzmxfbgzoiftigzuryg.supabase.co";
  const allowed = (s: string | undefined) => {
    try { const u = new URL(s ?? ""); return u.protocol === "https:" && u.host === devHost && u.pathname === "/" && !u.search && !u.hash && !u.username && !u.password; }
    catch { return false; }
  };
  return env.QS_CJ_DISCOVERY_ENABLED === "true" && env.VERCEL_ENV === "preview" &&
    allowed(env.NEXT_PUBLIC_SUPABASE_URL) && (!env.SUPABASE_URL || allowed(env.SUPABASE_URL)) &&
    typeof env.CJ_API_KEY === "string" && env.CJ_API_KEY.trim().length > 0;
}
export type CJProduct = { pid: string; title: string; sku: string };
export type CJVariant = { vid: string; pid: string; sku: string; title: string; productMinor: number; stock: number | null };
export type CJFreight = { method: string; shippingMinor: number; transit: string; includesListedExtras: boolean };
export function parseProductList(value: unknown): CJProduct[] {
  const products = list(obj(value).content).flatMap(group => list(obj(group).productList));
  if (products.length > 100) throw new Error("Unexpected catalogue page size.");
  const seen = new Set<string>();
  return products.map(row => {
    const p = obj(row); const pid = identity(p.id);
    if (seen.has(pid)) throw new Error("Duplicate supplier product.");
    seen.add(pid);
    return { pid, title: str(p.nameEn, 300), sku: str(p.sku, 160) };
  });
}
function parseVariant(value: unknown, expectedVid?: string, expectedPid?: string): CJVariant {
  const v = obj(value); const vid = identity(v.vid), pid = identity(v.pid);
  if ((expectedVid && expectedVid !== vid) || (expectedPid && expectedPid !== pid)) throw new Error("Supplier variant identity mismatch.");
  let stock: number | null = null;
  // Never equate an absent estimate or factory stock with available warehouse stock.
  if (Array.isArray(v.inventories)) {
    const valid = v.inventories.map(obj).filter(i => i.countryCode === "CN").map(i => i.cjInventory);
    if (valid.length > 0 && valid.every(x => typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= 1_000_000)) {
      stock = valid.reduce<number>((a, b) => a + (b as number), 0);
    }
  }
  return { vid, pid, sku: str(v.variantSku, 160), title: str(v.variantNameEn ?? v.variantSku, 300), productMinor: usdMinor(v.variantSellPrice), stock };
}
export function parseFreight(value: unknown): CJFreight[] {
  return list(value).map(row => {
    const v = obj(row);
    const shipping = usdMinor(v.logisticPrice);
    // When the provider publishes a total postage figure, choose it (never
    // understate the base quote). Otherwise include separately specified fees.
    const taxes = v.taxesFee == null ? 0 : usdMinor(v.taxesFee);
    const clearance = v.clearanceOperationFee == null ? 0 : usdMinor(v.clearanceOperationFee);
    const combined = shipping + taxes + clearance;
    const total = v.totalPostageFee == null ? combined : Math.max(combined, usdMinor(v.totalPostageFee));
    return { method: str(v.logisticName, 50), shippingMinor: integer(total, MAX_MINOR), transit: str(v.logisticAging, 50), includesListedExtras: v.totalPostageFee != null || v.taxesFee != null || v.clearanceOperationFee != null };
  }).sort((a,b) => a.shippingMinor-b.shippingMinor);
}
export function sandboxOrderBody(input: { vid: string; logisticName: string; origin: string; runId: string }) {
  if (country(input.origin) !== "CN") throw new Error("Sandbox pilot only supports the reviewed origin.");
  const vid = identity(input.vid), logisticName = str(input.logisticName, 50);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(input.runId)) throw new Error("Invalid sandbox test identity.");
  const hash = createHash("sha256").update(JSON.stringify([vid,logisticName,input.origin,input.runId])).digest("hex").slice(0,32);
  // No customer PII, no balance payment, no way to override the sandbox flag.
  return { orderNumber: "qs-sandbox-" + hash, shippingCountryCode: "US", shippingCountry: "United States",
    shippingProvince: "California", shippingCity: "Test City", shippingZip: "90001",
    shippingCustomerName: "Quincestone Sandbox Test", shippingAddress: "Sandbox fixture - not for delivery",
    logisticName, fromCountryCode: "CN", products: [{ vid, quantity: 1 }],
    isSandbox: 1, payType: 3, orderFlow: 1 };
}
export class CJClient {
  private token: { value: string; expires: number } | null = null;
  private pending: Promise<string> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private lastRequest = 0;
  private apiKey: string;
  private transport: Transport;
  private interval: number;
  constructor(apiKey: string, transport: Transport = fetch, interval = 1100) {
    if (!apiKey.trim() || apiKey.length > 200) throw new Error("CJ credential unavailable.");
    this.apiKey = apiKey;
    this.transport = transport;
    this.interval = interval;
  }
  private call(path: string, method: "GET" | "POST", body: unknown, token?: string): Promise<unknown> {
    // Serialized in-process, not a distributed quota. No automatic retry of writes.
    const work = async () => {
      const wait = this.lastRequest + this.interval - Date.now();
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
      this.lastRequest = Date.now();
      try {
        const response = await this.transport(new URL(path, API_ROOT), {
          method, headers: { "Content-Type": "application/json", ...(token ? { "CJ-Access-Token": token } : {}) },
          ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
          cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error();
        const envelope = obj(await response.json());
        if (envelope.code !== 200 || envelope.result !== true || envelope.data == null) throw new Error();
        return envelope.data;
      } catch { throw new Error("CJ request could not be confirmed. Check supplier availability and quota."); }
    };
    const request = this.queue.then(work, work);
    this.queue = request.catch(() => undefined);
    return request;
  }
  private async accessToken(): Promise<string> {
    if (this.token && this.token.expires > Date.now() + 60000) return this.token.value;
    if (this.pending) return this.pending;
    this.pending = (async () => {
      const d = obj(await this.call("authentication/getAccessToken", "POST", { apiKey: this.apiKey }));
      const value = str(d.accessToken, 1024), expires = Date.parse(str(d.accessTokenExpiryDate));
      if (!Number.isFinite(expires) || expires <= Date.now() + 60000) throw new Error("CJ authentication expired.");
      this.token = {value, expires};
      return value;
    })();
    try { return await this.pending; } finally { this.pending = null; }
  }
  async search(keyword: string) {
    const key = str(keyword, 80);
    const params = new URLSearchParams({ keyWord:key, page:"1", size:"12" });
    return parseProductList(await this.call("product/listV2?" + params, "GET", null, await this.accessToken()));
  }
  async variants(pid: string) {
    const id = identity(pid);
    const rows = list(await this.call("product/variant/query?" + new URLSearchParams({pid:id}), "GET", null, await this.accessToken()));
    if (rows.length > 500) throw new Error("Supplier variant list exceeds review limit.");
    return rows.map(v => parseVariant(v, undefined, id));
  }
  async variant(vid: string) {
    const id = identity(vid);
    return parseVariant(await this.call("product/variant/queryByVid?" + new URLSearchParams({vid:id, features:"enable_inventory"}), "GET", null, await this.accessToken()), id);
  }
  async freight(vid: string, origin: string, destination: string, zip?: string) {
    if (zip !== undefined && (destination !== "US" || !/^[0-9]{5}(-[0-9]{4})?$/.test(zip))) throw Error("Invalid US ZIP");
    const body = {...(zip === undefined ? {} : {zip}),startCountryCode:country(origin),endCountryCode:country(destination),products:[{vid:identity(vid),quantity:1}]};
    return parseFreight(await this.call("logistic/freightCalculate", "POST", body, await this.accessToken()));
  }
}
