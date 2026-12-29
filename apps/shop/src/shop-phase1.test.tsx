// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopEliteCollection, ShopEliteHome, ShopEliteProduct, ShopEliteSearch } from "./views/ShopElite";

const catalog = vi.hoisted(() => vi.fn());

vi.mock("./lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ order: catalog }) }),
    }),
  },
}));

beforeEach(() => {
  catalog.mockReset().mockResolvedValue({ data: [], error: null });
});

afterEach(() => cleanup());

const repoRoot = resolve(process.cwd(), "../..");
const readRepo = (path: string) => readFileSync(resolve(repoRoot, path), "utf8");

describe("QEU Phase 1 Shop boundaries", () => {
  it("shows Phase 2 seams without claiming readiness capabilities", async () => {
    render(<ShopEliteHome />);
    expect(await screen.findByText("No products are listed yet.")).toBeTruthy();

    expect(screen.getByRole("heading", { name: "Understand the system before personalizing it." })).toBeTruthy();
    expect(screen.getByText(/Recommendations, readiness scoring and lifecycle reminders are not active yet/i)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Standardize the requirement before ordering at scale." })).toBeTruthy();
    expect(screen.getByText(/does not imply bulk availability or fleet-ordering capability/i)).toBeTruthy();
  });

  it("fails closed when a requested product is not published", async () => {
    render(<ShopEliteProduct slug="not-published" />);
    expect(await screen.findByText(/This product is not published/i)).toBeTruthy();
  });
  it("routes durable customer identity through the canonical App Account", () => {
    const layout = readRepo("apps/shop/src/components/ShopLayout.tsx");
    const routes = readRepo("apps/shop/src/app/[[...slug]]/page.tsx");
    expect(layout).toContain('const account = "https://app.quincestone.com"');
    expect(layout).toContain('href="https://app.quincestone.com/account/businesses">Businesses</a>');
    expect(routes).toContain('href="https://app.quincestone.com/account/orders"');
    expect(`${layout}\n${routes}`).not.toContain("https://account.quincestone.com");
  });
});

describe("Shop catalog messages", () => {
  it("distinguishes loading and an empty catalog from a failed search", async () => {
    render(<ShopEliteCollection />);
    expect(screen.getByText("Loading products…")).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "missing" } });
    expect(await screen.findByText("No products are listed yet.")).toBeTruthy();
    expect(screen.queryByText("No matching products.")).toBeNull();
  });

  it.each([ShopEliteCollection, ShopEliteSearch])("reports unmatched queries in %s", async (View) => {
    // Only exercise filtering. The test row never renders as a product.
    catalog.mockResolvedValueOnce({ data: [{ id: "test", name: "fixture" }], error: null });
    render(<View />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "missing" } });
    expect(await screen.findByText("No matching products.")).toBeTruthy();
    expect(screen.queryByText("No products are listed yet.")).toBeNull();
  });

  it("does not report zero results when search fails", async () => {
    catalog.mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    render(<ShopEliteSearch />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "missing" } });
    expect(await screen.findByText("The catalog is unavailable.")).toBeTruthy();
    expect(screen.queryByText("0 results")).toBeNull();
  });

  it("does not infer publication when the request rejects", async () => {
    catalog.mockRejectedValueOnce(new Error("offline"));
    render(<ShopEliteProduct slug="unknown" />);
    expect(await screen.findByText("The catalog is unavailable.")).toBeTruthy();
    expect(screen.queryByText(/This product is not published/i)).toBeNull();
  });
});
