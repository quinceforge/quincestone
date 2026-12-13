import { createHash } from "node:crypto";

// Parses an operations form into exactly one governed RPC call. The database
// re-checks authority, state and bounds; this only rejects malformed input early.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Mirrors the transition tables enforced in 20261207070000 and 20261207073000.
export const fulfillmentNext: Record<string, readonly string[]> = {
  required: ["reviewing", "cancelled"],
  reviewing: ["approved", "cancelled"],
  approved: ["ordered", "processing", "cancelled"],
  ordered: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  cancelled: ["required"],
};
export const returnNext: Record<string, readonly string[]> = {
  requested: ["reviewing", "approved", "rejected"],
  reviewing: ["approved", "rejected"],
  approved: ["in_transit", "closed"],
  received: ["refund_pending", "closed"],
  rejected: ["closed"],
  refunded: ["closed"],
};
export const exceptionNext: Record<string, readonly string[]> = {
  open: ["acknowledged", "resolved", "dismissed"],
  acknowledged: ["resolved", "dismissed"],
};

// A resubmitted form against the same observed state maps to the same request
// key, so the database replays the first result instead of recording twice.
export function requestKey(...parts: string[]) {
  const hex = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export type OperationsCommand = { name: string; args: Record<string, unknown> };

export function parseOperationsCommand(form: FormData): OperationsCommand {
  const get = (key: string) => {
    const value = form.get(key);
    if (typeof value !== "string") throw new Error("Invalid form field.");
    return value.trim();
  };
  const id = (key: string) => {
    const value = get(key);
    if (!uuid.test(value)) throw new Error("Reload the record before acting.");
    return value;
  };
  const note = (min: number, max = 2000) => {
    const value = get("note");
    if (value.length > max || (min > 0 && value.length < min)) throw new Error(`Enter a note of ${min} to ${max} characters.`);
    return value || null;
  };
  const transition = (table: Record<string, readonly string[]>) => {
    const expected = get("expected"), target = get("target");
    if (!table[expected]?.includes(target)) throw new Error("That transition is not allowed from the current state.");
    return { expected, target };
  };
  const action = get("action");

  if (action === "exception-triage") {
    const { expected, target } = transition(exceptionNext);
    return { name: "commerce_triage_operational_exception", args: { target_exception: id("id"), expected_status: expected, target_status: target, note: note(target === "acknowledged" ? 0 : 10) } };
  }
  if (action === "inventory-count") {
    const counted = get("counted"), reason = get("reason");
    if (!/^\d+$/.test(counted) || Number(counted) > 1000000) throw new Error("Enter the counted whole quantity.");
    if (reason.length < 3 || reason.length > 500) throw new Error("Enter a count reason of 3 to 500 characters.");
    const variant = id("variant"), location = id("location"), version = get("version");
    if (!Number.isFinite(Date.parse(version))) throw new Error("Reload the stock level before counting.");
    return { name: "commerce_record_inventory_count", args: { target_variant: variant, target_location: location, target_counted: Number(counted), target_reason: reason, target_request_key: requestKey("inventory-count", variant, location, version, counted, reason) } };
  }
  if (action === "fulfillment-transition") {
    const { expected, target } = transition(fulfillmentNext);
    const carrier = get("carrier"), trackingNumber = get("trackingNumber"), trackingUrl = get("trackingUrl");
    if (target === "shipped" && (carrier.length < 2 || carrier.length > 80)) throw new Error("A carrier is required to ship.");
    if (trackingUrl && !/^https:\/\/\S+$/.test(trackingUrl)) throw new Error("Tracking links must use HTTPS.");
    return { name: "commerce_transition_fulfillment", args: { target_fulfillment: id("id"), expected_status: expected, target_status: target,
      target_carrier: target === "shipped" ? carrier : null, target_tracking_number: target === "shipped" ? trackingNumber || null : null,
      target_tracking_url: target === "shipped" ? trackingUrl || null : null, note: note(target === "cancelled" ? 10 : 0) } };
  }
  if (action === "return-transition") {
    const { expected, target } = transition(returnNext);
    return { name: "commerce_transition_return", args: { target_return: id("id"), expected_status: expected, target_status: target, note: note(["approved", "rejected", "closed"].includes(target) ? 10 : 0) } };
  }
  if (action === "detect-mismatches") return { name: "commerce_detect_inventory_mismatches", args: {} };
  if (action === "expire-reservations") return { name: "commerce_expire_inventory_reservations", args: { max_rows: 500 } };
  throw new Error("Unknown action.");
}
