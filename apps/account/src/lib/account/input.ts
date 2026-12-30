import { createHash } from "node:crypto";

export function requiredText(form: FormData, name: string, max: number) {
  const value = String(form.get(name) ?? "").trim();
  if (!value || value.length > max) throw new Error(`Invalid ${name}.`);
  return value;
}
export function optionalText(form: FormData, name: string, max: number) {
  const value = String(form.get(name) ?? "").trim();
  if (value.length > max) throw new Error(`Invalid ${name}.`);
  return value || null;
}
export function countryCode(value: string) {
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(normalized) ? normalized : null;
}
export function safeHttpsUrl(value: string | null | undefined) {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === "https:" ? url.toString() : null; }
  catch { return null; }
}
// A resubmitted request with the same content maps to the same key, so the
// database returns the first record instead of creating a duplicate.
export function contentRequestKey(...parts: unknown[]) {
  const hex = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function uuidField(form: FormData, name: string) {
  const value = String(form.get(name) ?? "").trim();
  if (!UUID.test(value)) throw new Error(`Invalid ${name}.`);
  return value;
}
// Return lines arrive as quantity:<order item id> fields. Quantities are bounded
// again by the database against what was ordered and already returned.
export function returnItems(form: FormData) {
  const items: Array<{ order_item_id: string; quantity: number }> = [];
  for (const [key, raw] of form.entries()) {
    if (!key.startsWith("quantity:")) continue;
    const id = key.slice("quantity:".length), value = String(raw).trim();
    if (!UUID.test(id) || !/^\d{1,3}$/.test(value)) throw new Error("Invalid return quantity.");
    if (Number(value) > 0) items.push({ order_item_id: id, quantity: Number(value) });
  }
  if (!items.length || items.length > 50) throw new Error("Select at least one item to return.");
  return items;
}
