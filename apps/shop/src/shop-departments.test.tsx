// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { departmentAvailability, departmentByKey } from "@quincestone/types/catalogue-taxonomy";
import { DepartmentNavItems, ShopLayout } from "./components/ShopLayout";
import { ShopEliteCollection, ShopEliteHome } from "./views/ShopElite";
import ShopPage, { generateMetadata } from "./app/[[...slug]]/page";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
}));

afterEach(() => cleanup());

const page = (slug: string[]) => ShopPage({ params: Promise.resolve({ slug }) });

describe("Shop departments", () => {
  it("shows all five departments as Soon and unlinked while no published product proves them", () => {
    render(<ShopLayout><p>content</p></ShopLayout>);
    const nav = screen.getByRole("navigation", { name: "Departments" });
    for (const label of ["Drive", "Living", "Travel", "Work", "Tech"]) {
      expect(within(nav).getByText(label).closest("a")).toBeNull();
    }
    expect(within(nav).getAllByText("Soon")).toHaveLength(5);
    expect(document.querySelector('a[href="/companion"], a[href="/home-outdoor"]')).toBeNull();
  });

  it("links a department once a published product, legacy or canonical, belongs to it", () => {
    render(<nav aria-label="test"><DepartmentNavItems availability={departmentAvailability(["companion"])} /></nav>);
    expect(screen.getByRole("link", { name: "Living" }).getAttribute("href")).toBe("/living");
    expect(screen.queryByRole("link", { name: /Drive|Travel|Work|Tech/ })).toBeNull();
    expect(screen.getAllByText("Soon")).toHaveLength(4);
  });

  it("renders the homepage department grid without unproven links", () => {
    render(<ShopEliteHome />);
    expect(screen.getByRole("heading", { name: "Five departments. One standard." })).toBeTruthy();
    for (const label of ["DRIVE", "LIVING", "TRAVEL", "WORK", "TECH"]) {
      expect(screen.getByText(label).closest("a")).toBeNull();
    }
  });

  it("gives an empty aisle an honest Soon state", async () => {
    const living = departmentByKey("living")!;
    const pet = living.aisles.find((aisle) => aisle.key === "pet")!;
    render(<ShopEliteCollection scope={{ kind: "aisle", department: living, aisle: pet }} />);
    expect(screen.getByText("SHOP / LIVING / PET")).toBeTruthy();
    expect(await screen.findByText(/Nothing in Pet has earned publication yet/)).toBeTruthy();
  });
});

describe("Shop catalogue routes", () => {
  it("redirects legacy collection paths to their aisle in one hop", async () => {
    await expect(page(["companion"])).rejects.toThrow("redirect:/living/pet");
    await expect(page(["home-outdoor"])).rejects.toThrow("redirect:/living/home");
    await expect(page(["pet"])).rejects.toThrow("redirect:/living/pet");
    await expect(page(["home"])).rejects.toThrow("redirect:/living/home");
  });

  it("routes departments and aisles to the collection view with the shared scope", async () => {
    const tech = await page(["tech"]);
    expect(tech.type).toBe(ShopEliteCollection);
    expect(tech.props.scope).toMatchObject({ kind: "department", department: { key: "tech" } });
    const care = await page(["living", "personal-care"]);
    expect(care.props.scope).toMatchObject({ kind: "aisle", aisle: { key: "personal_care" } });
    const all = await page(["products"]);
    expect(all.type).toBe(ShopEliteCollection);
    expect(all.props.scope).toBeUndefined();
  });

  it("publishes canonical metadata for departments, aisles and legacy paths", async () => {
    const meta = (slug: string[]) => generateMetadata({ params: Promise.resolve({ slug }) });
    expect(await meta(["living"])).toMatchObject({ title: "Living", alternates: { canonical: "/living" } });
    expect(await meta(["living", "pet"])).toMatchObject({ title: "Living / Pet", alternates: { canonical: "/living/pet" } });
    expect(await meta(["companion"])).toMatchObject({ alternates: { canonical: "/living/pet" } });
    expect(await meta(["constructor"])).toMatchObject({ title: "Shop" });
  });
});
