import { randomUUID } from "node:crypto";
import { readCatalog } from "./catalog.mjs";

export const contract = {
  openapi: "3.1.0",
  info: { title: "Quincestone API", version: "1.0.0" },
  components: { securitySchemes: { sandboxBearer: { type:"http",scheme:"bearer" } } },
  paths: {
    "/v1/qde/sandbox/checkout": { post: { operationId:"createSandboxCheckout", description:"Dev-only, designated payer, no live charges.", security:[{sandboxBearer:[]}],requestBody:{required:true,content:{"application/json":{schema:{type:"object",required:["invoice_id"],additionalProperties:false,properties:{invoice_id:{type:"string",format:"uuid"}}}}}},responses:{"200":{description:"Bound Stripe test Checkout URL"},"403":{description:"Invoice unavailable"},"503":{description:"Sandbox unavailable"}} } },
    "/v1/qde/sandbox/webhook": { post: {operationId:"reconcileSandboxCheckout",description:"Dev-only Stripe test event transport; raw signature required.",parameters:[{name:"Stripe-Signature",in:"header",required:true,schema:{type:"string"}}],responses:{"200":{description:"Event processed or quarantined"},"400":{description:"Invalid signature or live event"},"503":{description:"Retry reconciliation"}}} },
    "/v1/health": { get: { operationId: "health", responses: { "200": { description: "Process liveness only", content: { "application/json": { schema: { type: "object", required: ["status"], properties: { status: { const: "ok" } } } } } } } } },
    "/v1/catalog/products": { get: { operationId: "listCatalogRows", description: "Published catalogue rows; variants may repeat across media records.", parameters: [{name:"limit",in:"query",schema:{type:"integer",minimum:1,maximum:100,default:20}},{name:"offset",in:"query",schema:{type:"integer",minimum:0,maximum:9999,default:0}}], responses: {"200":{description:"Published catalogue rows"},"400":{description:"Invalid pagination"},"503":{description:"Catalogue unavailable"}} } },
    "/v1/openapi.json": { get: { operationId: "openapi", responses: { "200": { description: "API contract" } } } }
  }
};

export function handle(request, catalog = readCatalog) {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-request-id": randomUUID() };
  const reply = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } });
  const path = new URL(request.url).pathname;
  if (!["/v1/health", "/v1/openapi.json", "/v1/catalog/products"].includes(path)) return reply({ error: "not_found" }, 404);
  if (request.method !== "GET") return reply({ error: "method_not_allowed" }, 405, { allow: "GET" });
  if (path === "/v1/catalog/products") return catalog(new URL(request.url)).then(result => reply(result.body,result.status));
  return reply(path === "/v1/health" ? { status: "ok" } : contract);
}
