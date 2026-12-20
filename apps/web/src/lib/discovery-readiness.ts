// Readiness checks, not channel eligibility or live website verification.
export const checks = [
  ["identity", "Business identity", "Business name and public contact information"],
  ["products", "Product pages", "Accurate product descriptions, prices and images"],
  ["policies", "Customer policies", "Returns, delivery and privacy information"],
  ["offers", "Offer accuracy", "Sampled price and availability against the real catalogue"],
  ["access", "Public accessibility", "Public product and image URLs"],
  ["market", "Market eligibility", "Merchant identity and country requirements"],
  ["visibility", "AI visibility", "Exact prompt, channel, time and observed result"],
] as const;
export type Observation = { state: "observed" | "missing" | "not_assessed"; evidence: string };
export type Observations = Partial<Record<(typeof checks)[number][0], Observation>>;
export type FeedIssue = { row: number; field: string; message: string };
export type FeedResult = { status: "not_assessed" | "invalid" | "format_checks_passed"; rows: number; validRows: number; issues: FeedIssue[] };
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && !/^(null|n\/a|unknown)$/i.test(v.trim());
export function publicUrl(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 2048) return false;
  try { const url = new URL(v); return ["https:", "http:"].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password; } catch { return false; }
}
const country = (v: unknown) => typeof v === "string" && /^[A-Z]{2}$/.test(v);
const fields = ["item_id", "title", "description", "brand", "seller_name"];
const availability = ["in_stock", "out_of_stock", "pre_order", "backorder", "unknown"];
export function validateFeed(input: string): FeedResult {
  if (!input.trim()) return { status: "not_assessed", rows: 0, validRows: 0, issues: [] };
  if (input.length > 200000) return { status: "invalid", rows: 0, validRows: 0, issues: [{ row: 0, field: "input", message: "Limit: 200,000 characters." }] };
  const lines = input.split(/\r?\n/).filter(line => line.trim());
  if (lines.length > 500) return { status: "invalid", rows: 0, validRows: 0, issues: [{ row: 0, field: "input", message: "Limit: 500 product rows." }] };
  const issues: FeedIssue[] = [];
  const seen = new Map<string, number>();
  const invalid = new Set<number>();
  const add = (row: number, field: string, message: string) => { invalid.add(row); if (issues.length < 100) issues.push({ row, field, message }); };
  lines.forEach((line, i) => {
    const row = i + 1; let parsed: unknown;
    try { parsed = JSON.parse(line); } catch { add(row, "record", "Use one JSON object per line."); return; }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) { add(row, "record", "Expected a product object."); return; }
    const item = parsed as Record<string, unknown>;
    for (const f of fields) if (!text(item[f])) add(row, f, "Required non-placeholder text.");
    for (const f of ["url", "image_url"]) if (!publicUrl(item[f])) add(row, f, "Absolute HTTP(S) URL without credentials required.");
    if (typeof item.price !== "string" || !/^\d+(?:\.\d+)? [A-Z]{3}$/.test(item.price)) add(row, "price", "Expected amount and currency, e.g. 18.00 USD.");
    if (typeof item.availability !== "string" || !availability.includes(item.availability)) add(row, "availability", "Expected supported explicit availability.");
    if (!country(item.store_country)) add(row, "store_country", "Expected two-letter uppercase country code.");
    if (!Array.isArray(item.target_countries) || !item.target_countries.length || !item.target_countries.every(country) || new Set(item.target_countries).size !== item.target_countries.length) add(row, "target_countries", "Expected distinct uppercase two-letter country codes.");
    if (text(item.item_id)) {
      const id = item.item_id;
      const prior = seen.get(id);
      if (prior !== undefined) { add(prior, "item_id", "Duplicate ID."); add(row, "item_id", "Duplicate ID."); } else seen.set(id, row);
    }
    // Reject checkout enablement in this discovery-only pilot, including non-boolean variants.
    if (Object.hasOwn(item, "is_eligible_checkout") && item.is_eligible_checkout !== false) add(row, "is_eligible_checkout", "Checkout must remain disabled.");
  });
  return { status: invalid.size ? "invalid" : "format_checks_passed", rows: lines.length, validRows: lines.length - invalid.size, issues };
}
export function reviewObservations(input: Observations) {
  return checks.map(([key, label]) => {
    const item = input[key];
    const evidence = typeof item?.evidence === "string" ? item.evidence.trim().slice(0, 160) : "";
    const state: Observation["state"] = evidence && (item?.state === "observed" || item?.state === "missing") ? item.state : "not_assessed";
    return { key, label, state, evidence: state === "not_assessed" ? "" : evidence };
  });
}
export function buildReview(input: Observations, feed: FeedResult) {
  const observations = reviewObservations(input);
  return {
    kind: "discovery_readiness_v1",
    authority: "merchant_supplied_unverified",
    observations: observations.map(({key, state, evidence}) => ({key, state, evidence})),
    feed: { status: feed.status, rows: feed.rows, validRows: feed.validRows },
    recommendation: "Human review of business evidence, offer accuracy, market requirements and product-feed format. No ranking or provider acceptance is implied.",
  };
}

// A cost-free, local summary: no contact data, raw product records, or evidence text.
export function buildFreeSummary(input: Observations, feed: FeedResult): string {
  const observations = reviewObservations(input);
  const order = { missing: 0, not_assessed: 1, observed: 2 } as const;
  const sorted = [...observations].sort((a, b) => order[a.state] - order[b.state]);
  const next = { missing: "Fix identified gap", not_assessed: "Inspect and document", observed: "Verify and retain evidence" } as const;
  const lines = [
    "Quincestone Edge — Free readiness summary",
    "Local self-assessment only; no provider approval, ranking or verified website inspection.",
    "",
    "Catalogue format: " + feed.status.replaceAll("_", " "),
    "Rows passing local checks: " + feed.validRows + " / " + feed.rows,
    "",
    "Prioritized next steps:",
    ...sorted.map(item => "- " + item.label + ": " + next[item.state]),
  ];
  if (feed.issues.length) {
    lines.push("", "Sample format issues (up to 20):");
    lines.push(...feed.issues.slice(0, 20).map(issue => (issue.row ? "Row " + issue.row : "Input") + " — " + issue.field + ": " + issue.message));
  }
  lines.push("", "Contact Quincestone if you want a scoped human review. No account or payment is required for this local check.");
  return lines.join("\n");
}
