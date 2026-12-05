// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ShopHome } from "./views/ShopHome";

describe("Shop homepage", () => {
  afterEach(() => cleanup());

  it("leads with the Shop promise and both entry points", () => {
    render(<ShopHome />);
    expect(screen.getByRole("heading", { level: 1, name: "Better things for every part of life." })).toBeTruthy();
    expect(screen.getByText(/thoughtfully brought together to make everyday choices simpler/i)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Explore the Shop/ })[0].getAttribute("href")).toBe("/products");
    expect(screen.getByRole("link", { name: "Discover categories" }).getAttribute("href")).toBe("#categories");
  });

  it("links every department to its collection", () => {
    render(<ShopHome />);
    const section = document.getElementById("categories")!;
    const hrefs = Array.from(section.querySelectorAll("a")).map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/drive", "/home-outdoor", "/companion", "/travel", "/products", "/products"]);
  });

  it("shows an honest empty state instead of placeholder products", async () => {
    render(<ShopHome />);
    expect(await screen.findByRole("heading", { name: "Our first products are being finalised." })).toBeTruthy();
    expect(document.querySelector(".qs-elite-card")).toBeNull();
  });
});
