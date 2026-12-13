import { describe, expect, it } from "vitest";
import { parseOperationsCommand, requestKey } from "./operations-command";

const id = "e7000000-0000-4000-8000-000000000001";
const form = (fields: Record<string, string>) => { const data = new FormData(); for (const [k, v] of Object.entries(fields)) data.set(k, v); return data; };
const ship = { action: "fulfillment-transition", id, expected: "processing", target: "shipped", carrier: "Synthetic Carrier", trackingNumber: "SYN123", trackingUrl: "https://tracking.example.invalid/SYN123", note: "" };

describe("operations commands", () => {
  it("ships with carrier and tracking against the observed state", () => expect(parseOperationsCommand(form(ship))).toEqual({ name: "commerce_transition_fulfillment", args: {
    target_fulfillment: id, expected_status: "processing", target_status: "shipped", target_carrier: "Synthetic Carrier", target_tracking_number: "SYN123",
    target_tracking_url: "https://tracking.example.invalid/SYN123", note: null } }));
  it("rejects shipping without a carrier", () => expect(() => parseOperationsCommand(form({ ...ship, carrier: "" }))).toThrow());
  it("rejects non-HTTPS tracking links", () => expect(() => parseOperationsCommand(form({ ...ship, trackingUrl: "http://tracking.example.invalid" }))).toThrow());
  it("rejects skipping human review", () => expect(() => parseOperationsCommand(form({ ...ship, expected: "required" }))).toThrow());
  it("requires a reason to cancel", () => expect(() => parseOperationsCommand(form({ ...ship, target: "cancelled", note: "short" }))).toThrow());
  it("requires a note to approve a return", () => expect(() => parseOperationsCommand(form({ action: "return-transition", id, expected: "requested", target: "approved", note: "" }))).toThrow());
  it("does not let the browser mark a return refunded", () => expect(() => parseOperationsCommand(form({ action: "return-transition", id, expected: "refund_pending", target: "refunded", note: "Synthetic refund note" }))).toThrow());
  it("acknowledges an exception without a note", () => expect(parseOperationsCommand(form({ action: "exception-triage", id, expected: "open", target: "acknowledged", note: "" }))).toMatchObject({ args: { note: null } }));
  it("requires a note to resolve an exception", () => expect(() => parseOperationsCommand(form({ action: "exception-triage", id, expected: "open", target: "resolved", note: "" }))).toThrow());
  const count = { action: "inventory-count", variant: id, location: id, version: "2026-12-07T00:00:00Z", counted: "0", reason: "Cycle count" };
  it.each(["-1", "1.5", "1e3", "1000001", ""])("rejects invalid count %s", (counted) => expect(() => parseOperationsCommand(form({ ...count, counted }))).toThrow());
  it("rejects a count without the observed level version", () => expect(() => parseOperationsCommand(form({ ...count, version: "" }))).toThrow());
  it("replays a resubmitted count and keys a changed count separately", () => {
    const first = parseOperationsCommand(form(count)), again = parseOperationsCommand(form(count)), changed = parseOperationsCommand(form({ ...count, counted: "1" }));
    expect(first).toMatchObject({ name: "commerce_record_inventory_count", args: { target_counted: 0 } });
    expect(first.args.target_request_key).toBe(again.args.target_request_key);
    expect(first.args.target_request_key).not.toBe(changed.args.target_request_key);
    expect(requestKey("a")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it("rejects unknown actions", () => expect(() => parseOperationsCommand(form({ action: "receive-anything" }))).toThrow());
});
