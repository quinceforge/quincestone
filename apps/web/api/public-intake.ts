import { createHmac } from "node:crypto";

const MAX_BODY = 24_000;
const kinds = ["assessment_requests", "contact_messages", "implementation_applications"];
const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
type Env = Record<string, string | undefined>;
type Headers = Record<string, string | string[] | undefined>;
type Input = { method?: string; headers: Headers; body?: unknown };
type Result = { status: number; body: Record<string, unknown> };
const result = (status: number, code: string): Result => ({ status, body: { code } });
const unavailable = () => result(503, "unavailable");
const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
function header(h: Headers, name: string) { return typeof h[name] === "string" ? h[name] : ""; }

export async function handlePublicIntake(req: Input, env: Env, transport: typeof fetch = fetch): Promise<Result> {
  if (req.method !== "POST") return result(405, "method_not_allowed");
  // No implicit fallback to another project, browser grants, or unverified bot protection.
  const origin = env.QUINCESTONE_INTAKE_ORIGIN;
  const dbUrl = env.QUINCESTONE_INTAKE_SUPABASE_URL;
  const role = env.QUINCESTONE_INTAKE_SERVICE_ROLE_KEY;
  const botSecret = env.QUINCESTONE_INTAKE_TURNSTILE_SECRET;
  const quotaSecret = env.QUINCESTONE_INTAKE_QUOTA_SECRET;
  if (env.QUINCESTONE_INTAKE_ENABLED !== "true" || !origin || !dbUrl || !role || !botSecret || !quotaSecret || quotaSecret.length < 32) return unavailable();
  let host: string;
  try {
    const site = new URL(origin);
    const project = new URL(dbUrl);
    if (site.protocol !== "https:" || site.origin !== origin || project.protocol !== "https:" || project.origin !== dbUrl || !/^[a-z0-9]+\.supabase\.co$/.test(project.hostname)) return unavailable();
    host = site.hostname;
  } catch { return unavailable(); }
  if (header(req.headers,"origin") !== origin) return result(403,"origin_not_allowed");
  if (!/^application\/json(?:\s*;|$)/i.test(header(req.headers,"content-type"))) return result(415,"unsupported_content_type");
  const declared = header(req.headers,"content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY)) return result(413,"request_too_large");
  let input: unknown;
  try {
    const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    if (!raw || Buffer.byteLength(raw,"utf8") > MAX_BODY) return result(413,"request_too_large");
    input = JSON.parse(raw);
  } catch { return result(400,"invalid_request"); }
  if (!plain(input) || Object.keys(input).some(k=>!["requestId","kind","payload","challenge"].includes(k))) return result(400,"invalid_request");
  const requestId = text(input.requestId), kind = text(input.kind), challenge = text(input.challenge);
  const payload = input.payload;
  if (!requestIdPattern.test(requestId) || !kinds.includes(kind) || !challenge || challenge.length > 2048 || !plain(payload)) return result(400,"invalid_request");
  const email = text(payload.email).toLowerCase();
  if (email.length > 254 || !emailPattern.test(email) || text(payload.company_site) || Object.keys(payload).some(k=>!["name","email","company","website","message","company_site","contact_reason","assessment"].includes(k))) return result(400,"invalid_request");
  try {
    const verified = await transport("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({secret:botSecret,response:challenge}),redirect:"error",signal:globalThis.AbortSignal.timeout(8000)
    });
    if (!verified.ok) return unavailable();
    const bot: unknown = await verified.json();
    if (!plain(bot) || bot.success !== true || bot.hostname !== host || bot.action !== "public_intake") return result(403,"challenge_failed");
    const rpc = (name:string, args:Record<string,unknown>) => transport(dbUrl + "/rest/v1/rpc/" + name, {
      method:"POST", headers:{"content-type":"application/json",apikey:role,authorization:"Bearer "+role},
      body:JSON.stringify(args),redirect:"error",signal:globalThis.AbortSignal.timeout(8000)
    });
    // Keyed fingerprint avoids retaining a raw email address in the quota ledger.
    // Both quota buckets are consumed in one database transaction; no browser or in-memory fallback.
    const fingerprint = createHmac("sha256",quotaSecret).update(email).digest("hex");
    const quota = await rpc("consume_public_intake_quota",{target_fingerprint:fingerprint});
    if (!quota.ok) return unavailable();
    if (await quota.json() !== true) return result(429,"rate_limited");
    const persisted = await rpc("submit_public_intake_v2",{request_id:requestId,submission_kind:kind,payload});
    if (!persisted.ok) {
      const detail: unknown = await persisted.json().catch(()=>null);
      if (plain(detail) && detail.code === "PT429") return result(429,"rate_limited");
      if (plain(detail) && detail.code === "22023") return result(400,"invalid_request");
      return result(503,"unconfirmed");
    }
    const reference: unknown = await persisted.json();
    if (reference !== requestId) return result(503,"unconfirmed");
    return {status:200,body:{reference}};
  } catch { return result(503,"unconfirmed"); }
}

export default async function handler(req: Input, res: any) {
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  const reply = await handlePublicIntake(req,process.env);
  return res.status(reply.status).json(reply.body);
}
