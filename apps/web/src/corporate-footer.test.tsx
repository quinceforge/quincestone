// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CorporateFooter } from "./components/CorporateFooter";

describe("Corporate institutional directory", () => {
  it("presents four public navigation groups with preserved commerce and legal routes", () => {
    render(<MemoryRouter><CorporateFooter /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Quincestone home" })).toBeTruthy();
    for (const label of ["Platform", "Solutions", "Commerce", "Company"]) {
      expect(screen.getByRole("heading", { name: label })).toBeTruthy();
    }
    expect(document.querySelectorAll(".corporate-footer__group")).toHaveLength(4);
    expect(screen.getByRole("link", { name: "Opportunities" }).getAttribute("href")).toBe("/opportunities");
    expect(screen.getByRole("link", { name: "Business" }).getAttribute("href")).toBe("/business");
    expect(screen.getByRole("link", { name: "Shop" }).getAttribute("href")).toBe("https://shop.quincestone.com");
    expect(screen.getByRole("link", { name: "Privacy" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Terms" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Security" }).length).toBeGreaterThan(0);
  });

  it("keeps personal account and shopping utilities outside corporate navigation", () => {
    render(<MemoryRouter><CorporateFooter /></MemoryRouter>);
    expect(screen.queryByRole("navigation", { name: "Account" })).toBeNull();
    for (const label of ["Sign in", "Create account", "Orders", "Saved"]) {
      expect(screen.queryByRole("link", { name: label })).toBeNull();
    }
    expect(document.querySelector('a[href*="account.quincestone.com"]')).toBeNull();
  });
});
