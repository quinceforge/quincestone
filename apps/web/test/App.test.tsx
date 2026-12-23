// @vitest-environment jsdom

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { vi } from "vitest";

describe("Quincestone application", () => {
  it("starts a new route at the top after footer navigation", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    try {
      render(<MemoryRouter initialEntries={["/edge"]}><App /></MemoryRouter>);
      scrollTo.mockClear();
      fireEvent.click(screen.getAllByRole("link", { name: "Overview" }).slice(-1)[0]);
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Discover. Build. Operate. Scale.");
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    } finally {
      scrollTo.mockRestore();
    }
  });

  it("replaces Edge metadata when navigating to Business", () => {
    render(<MemoryRouter initialEntries={["/edge"]}><App /></MemoryRouter>);
    expect(document.title).toContain("Quincestone Edge");

    fireEvent.click(screen.getAllByRole("link", { name: "Business" })[0]);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Your website should do more than receive people.");
    expect(document.title).toBe("Quincestone Business — From interaction to outcome");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://www.quincestone.com/business");
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(document.title);

    fireEvent.click(screen.getAllByRole("link", { name: "Start with an assessment" })[0]);
    expect(document.title).toBe("Quincestone Assessment — Find where value is being lost");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://www.quincestone.com/assessment");
  });

  it("renders the canonical homepage positioning", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /Intent into outcomes\./i })).toBeTruthy();
    expect(screen.getByText("Quincestone is a technology and commerce company building digital experiences, products and business infrastructure. Across Commerce, Edge, Business and Deal, we help people and organizations discover, build and improve what moves them forward.")).toBeTruthy();
    expect(screen.getByText("INTENT", { exact: true })).toBeTruthy();
    expect(screen.getAllByText("OUTCOME", { exact: true }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "Start an assessment" }).some(link => link.getAttribute("href") === "/assessment")).toBe(true);
    expect(screen.getAllByRole("link", { name: /^Explore the Shop$/ }).every(link => link.getAttribute("href") === "https://shop.quincestone.com")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Explore the Shop" }).some(link => link.getAttribute("href") === "https://shop.quincestone.com")).toBe(true);
    for (const stage of document.querySelectorAll(".qs-commerce-rail > div, .qs-model-step, .qs-live-stages button, .qs-outcome-options button, .qs-show-me-nav button, .qs-map-stage")) {
      expect(stage.textContent).not.toMatch(/^\s*\d{2}\b/);
    }
    expect(screen.getByRole("tab", { name: /^Understand$/ })).toBeTruthy();
  });

  it.each(["System stages", "Business outcomes"])("associates every %s tab with its panel and supports roving focus", (name) => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const tabs = within(screen.getByRole("tablist", { name })).getAllByRole("tab");
    const panel = (tab: HTMLElement) => document.getElementById(tab.getAttribute("aria-controls") ?? "")!;
    expect(new Set(tabs.map(tab => tab.getAttribute("aria-controls"))).size).toBe(tabs.length);
    tabs.forEach((tab, index) => {
      expect(tab.getAttribute("aria-selected")).toBe(String(index === 0));
      expect(tab.tabIndex).toBe(index === 0 ? 0 : -1);
      expect(panel(tab).getAttribute("role")).toBe("tabpanel");
      expect(panel(tab).getAttribute("aria-labelledby")).toBe(tab.id);
      expect(panel(tab).hidden).toBe(index !== 0);
    });
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[0].tabIndex).toBe(-1);
    expect(panel(tabs[0]).hidden).toBe(true);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].tabIndex).toBe(0);
    expect(panel(tabs[1]).hidden).toBe(false);
  });

  it("makes the page behind the mobile menu inert and restores it on Escape", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const menu = document.querySelector(".marketing-menu")!;
    const background = Array.from(document.querySelectorAll(".corporate-shell > :not(header)"));
    const header = document.querySelector(".marketing-header")!;
    const previousOverflow = document.body.style.overflow;
    try {
      document.body.style.overflow = "auto";
      fireEvent.click(menu);
      expect(menu.getAttribute("aria-expanded")).toBe("true");
      expect(background.length).toBeGreaterThanOrEqual(3);
      expect(background.every(element => element.hasAttribute("inert"))).toBe(true);
      expect(header.hasAttribute("inert")).toBe(false);
      expect(document.body.style.overflow).toBe("hidden");
      fireEvent.keyDown(window, { key: "Escape" });
      expect(menu.getAttribute("aria-expanded")).toBe("false");
      expect(background.every(element => !element.hasAttribute("inert"))).toBe(true);
      expect(document.body.style.overflow).toBe("auto");
    } finally {
      if (menu.getAttribute("aria-expanded") === "true") fireEvent.keyDown(window, { key: "Escape" });
      document.body.style.overflow = previousOverflow;
    }
  });

  it("exposes the opportunities journey through corporate commerce navigation", () => {
    render(<MemoryRouter initialEntries={["/opportunities"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: "Find the next opportunity worth building." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Commerce" }));
    expect(within(document.querySelector(".marketing-nav") as HTMLElement).getByRole("link", { name: /Opportunities/ }).getAttribute("href")).toBe("/opportunities");
    expect(screen.getAllByRole("link", { name: "Start an assessment" }).some(link => link.getAttribute("href") === "/assessment")).toBe(true);
    expect(screen.getByRole("heading", { name: "Four ways to move forward." })).toBeTruthy();
  });

  it("keeps corporate footer focused on four public groups and excludes account utilities", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const footer = screen.getByRole("contentinfo", { name: "Quincestone corporate footer" });
    expect(within(footer).getByRole("link", { name: "Opportunities" }).getAttribute("href")).toBe("/opportunities");
    expect(footer.querySelectorAll(".corporate-footer__group")).toHaveLength(4);
    expect(footer.querySelector(".corporate-footer__account")).toBeNull();
  });

  it("renders a functional not-found route", () => {
    render(<MemoryRouter initialEntries={["/outside-the-map"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "This route is outside the map." })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Return home" }).getAttribute("href")).toBe("/");
  });

  it("hands individual identity to the canonical Account surface", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getAllByRole("link", { name: "Sign in" }).some((link) => link.getAttribute("href") === "https://app.quincestone.com/sign-in")).toBe(true);
    expect(document.querySelector('a[href*="account.quincestone.com"]')).toBeNull();
    expect(document.querySelector(".qds-mobile-account")).toBeNull();
    expect(document.querySelector(".qds-mobile-signup")?.getAttribute("href")).toBe("/assessment");
    expect(screen.getAllByRole("link", { name: "Get started" }).some((link) => link.getAttribute("href") === "/assessment")).toBe(true);
    expect(document.querySelectorAll(".marketing-nav .nav-group")).toHaveLength(4);
  });

  it.each([
    ["/discover", "Understand what is actually happening."],
    ["/build", "Turn understanding into infrastructure."],
    ["/operate", "Make the system act."],
    ["/scale", "Learn from outcomes and expand what works."],
  ])("renders the canonical corporate pillar at %s", (route, heading) => {
    render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
    expect(screen.getByRole("tablist", { name: /capabilities/i })).toBeTruthy();
  });

  it("hands off to the public Deals foundation honestly", () => {
    render(<MemoryRouter initialEntries={["/deal"]}><App /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Explore Deals foundation" }).getAttribute("href")).toBe("https://quincestonedeals.app/");
    expect(screen.getByText(/shared approvals, signatures and payments are not connected/i)).toBeTruthy();
  });

  it("lets a visitor inspect the homepage authority boundary", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    fireEvent.click(screen.getByRole("tab", { name: /Apply policy/i }));
    expect(within(screen.getByRole("tabpanel", { name: "Apply policy" })).getByText("Human review required where authority is insufficient.")).toBeTruthy();
  });

  it.each([
    ["/edge", "Intelligence with an authority boundary."],
    ["/commerce", "A considered way to discover and shop."],
    ["/about", "Built for the distance between demand and outcome."],
  ])("renders the upgraded corporate detail at %s", (route, heading) => {
    render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
  });
});
