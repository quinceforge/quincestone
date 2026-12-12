import { randomUUID } from "node:crypto";

export const contract = {
  openapi: "3.1.0",
  info: { title: "Quincestone API", version: "1.0.0" },
  paths: {
    "/v1/health": { get: { operationId: "health", responses: { "200": { description: "Process liveness only", content: { "application/json": { schema: { type: "object", required: ["status"], properties: { status: { const: "ok" } } } } } } } } },
    "/v1/openapi.json": { get: { operationId: "openapi", responses: { "200": { description: "API contract" } } } }
  }
};

export function handle(request) {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-request-id": randomUUID() };
  const reply = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } });
  const path = new URL(request.url).pathname;
  if (!["/v1/health", "/v1/openapi.json"].includes(path)) return reply({ error: "not_found" }, 404);
  if (request.method !== "GET") return reply({ error: "method_not_allowed" }, 405, { allow: "GET" });
  return reply(path === "/v1/health" ? { status: "ok" } : contract);
}
