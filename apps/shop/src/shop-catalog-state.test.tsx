// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopEliteCollection, ShopEliteProduct, ShopEliteSearch } from "./views/ShopElite";

const catalog = vi.hoisted(() => vi.fn());
vi.mock("./lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ order: () => ({abortSignal: catalog}) }) }),
    }),
  },
}));
beforeEach(() => { catalog.mockReset().mockResolvedValue({ data: [], error: null }); });
afterEach(() => cleanup());

describe("Shop catalog messages", () => {
  it("reports unpublished only after a successful empty product lookup", async () => {
    render(<ShopEliteProduct slug="unknown" />);
    expect(await screen.findByText("This product is not published.")).toBeTruthy();
  });

  it.each([ShopEliteCollection, ShopEliteSearch])("distinguishes loading and an empty catalog from a failed search in %s", async View => {
    render(<View />);
    expect(screen.getByText("Loading products…")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing" } });
    expect(await screen.findByText("No products available here yet.")).toBeTruthy();
    expect(screen.queryByText("No matching products.")).toBeNull();
  });

  it.each([ShopEliteCollection,ShopEliteSearch])("reports unmatched queries in %s", async View => {
    catalog.mockResolvedValueOnce({data:[{id:"one",variant_id:"v",name:"fixture",collection:"work"}],error:null});
    render(<View />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing" } });
    expect(await screen.findByText("No matching products.")).toBeTruthy();
    expect(screen.queryByText("No products available here yet.")).toBeNull();
  });

  it.each([ShopEliteCollection, ShopEliteSearch])("does not report zero results when search fails in %s", async View => {
    catalog.mockResolvedValueOnce({data:null,error:{message:"offline"}});
    render(<View />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing" } });
    expect(await screen.findByText("We couldn’t load the collection.")).toBeTruthy();
    expect(screen.queryByText("No matching products.")).toBeNull();
  });

  it.each(["offline","malformed","partial"])("does not infer publication on %s responses",async kind=>{
    if(kind==="offline")catalog.mockRejectedValueOnce(new Error("offline"));
    else catalog.mockResolvedValueOnce({data:kind==="partial"?[{id:"one"}]:{},error:null});
    render(<ShopEliteProduct slug="unknown"/>);
    expect(await screen.findByText("We couldn’t load the collection.")).toBeTruthy();
    expect(screen.queryByText("This product is not published.")).toBeNull();
  });
});
