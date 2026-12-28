import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const contract = "docs/QS-ONE-001-consolidation-and-completion-governance.md";
const links = [
  ["AGENTS.md", contract],
  ["README.md", contract],
  ["docs/12_RELEASE_PROCESS.md", "QS-ONE-001-consolidation-and-completion-governance.md"],
];

test("institutional complete-work contract exists and is referenced by all release authorities", () => {
  assert.ok(existsSync(new URL(`../${contract}`, import.meta.url)));
  for (const [path, reference] of links) {
    assert.ok(read(path).includes(reference), `${path} must link the canonical contract`);
  }
});

test("completion requires exact-source evidence, independent review and truthful blocked reporting", () => {
  const body = read(contract);
  for (const phrase of ["exact final source SHA", "Artemis", "independent reviewer", "BLOCKED", "PARTIAL PASS", "rollback", "end-to-end", "tenant isolation"]) {
    assert.ok(body.toLowerCase().includes(phrase.toLowerCase()), `Missing governance rule: ${phrase}`);
  }
});

test("one-platform ownership is explicit and commercial operations remain separately authorized", () => {
  const body = read(contract);
  for (const phrase of ["apps/web", "apps/shop", "apps/app", "apps/deals", "apps/admin", "apps/api", "supabase/*", "Stripe", "Human"]) {
    assert.ok(body.includes(phrase), `Missing platform boundary: ${phrase}`);
  }
  assert.match(body, /production migrations.*payments/i);
});
