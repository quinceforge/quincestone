// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import { vi } from "vitest";

describe("Quincestone application", () => {
  it("starts a new route at the top after footer navigation", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    try {
      render(<MemoryRouter initialEntries={["/edge"]}><App /></MemoryRouter>);
      scrollTo.mockClear();
      fireEvent.click(screen.getAllByRole("link", { name: "Operating model" }).slice(-1)[0]);
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Discover. Build. Operate. Scale.");
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    } finally {
      scrollTo.mockRestore();
    }
  });

  it("replaces Edge metadata when navigating to Business", () => {
    render(<MemoryRouter initialEntries={["/edge"]}><App /></MemoryRouter>);
    expect(document.title).toContain("Quincestone Edge");

    fireEvent.click(screen.getAllByRole("link", { name: "For businesses" })[0]);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Build, sell and operate with Quincestone.");
    expect(document.title).toBe("For businesses | Quincestone");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://www.quincestone.com/business");
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(document.title);

    fireEvent.click(screen.getAllByRole("link", { name: "Start with an assessment" })[0]);
    expect(document.title).toBe("Quincestone Assessment — Find where value is being lost");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://www.quincestone.com/assessment");
  });

  it("renders the canonical homepage positioning", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { level: 1, name: /Intent\s*into outcomes\./i })).toBeTruthy();
    expect(screen.getByText(/Quincestone is a commerce-first technology company\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore the ecosystem" }).getAttribute("href")).toBe("/ecosystem");
    expect(screen.getByRole("link", { name: "Visit the Shop" }).getAttribute("href")).toBe("https://shop.quincestone.com");
    expect(screen.getByRole("heading", { name: "Built in Nigeria. Designed for international markets." })).toBeTruthy();
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://www.quincestone.com/");
  });

  it("renders a functional not-found route", () => {
    render(<MemoryRouter initialEntries={["/outside-the-map"]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "This route is outside the map." })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Return home" }).getAttribute("href")).toBe("/");
  });

  it("hands individual identity to the canonical Account surface", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(screen.getAllByRole("link", { name: "Sign in" }).some((link) => link.getAttribute("href") === "https://account.quincestone.com/sign-in")).toBe(true);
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

  it("lets a visitor inspect the Edge authority boundary", () => {
    render(<MemoryRouter initialEntries={["/edge"]}><App /></MemoryRouter>);
    fireEvent.click(screen.getByRole("tab", { name: /Policy/ }));
    expect(screen.getByText("Human review required")).toBeTruthy();
  });

  it("links every ecosystem product to its live destination", () => {
    render(<MemoryRouter initialEntries={["/ecosystem"]}><App /></MemoryRouter>);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    for (const destination of ["https://shop.quincestone.com", "https://quincestonedeals.app", "https://app.quincestone.com", "https://account.quincestone.com/sign-in", "https://admin.quincestone.com", "/edge"]) {
      expect(hrefs).toContain(destination);
    }
  });

  it("preselects the contact reason from a partnership pathway", () => {
    render(<MemoryRouter initialEntries={["/contact?reason=platform-integration"]}><App /></MemoryRouter>);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("platform-integration");
    expect(screen.getByRole("heading", { level: 1, name: "Talk to Quincestone." })).toBeTruthy();
  });

  it.each([
    ["/edge", "Intelligence with an authority boundary."],
    ["/commerce", "A considered way to discover and shop."],
    ["/about", "We build the infrastructure of trusted commerce."],
    ["/ecosystem", "Every product has one job. Together they cover the whole journey."],
    ["/customers", "Better things, chosen carefully."],
    ["/trust", "Trust is built at the boundary."],
    ["/legal", "Policies that say what we actually do."],
  ])("renders the corporate page at %s", (route, heading) => {
    render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
  });
});
