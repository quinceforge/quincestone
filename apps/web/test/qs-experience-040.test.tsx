// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App";
import { ContentPage } from "../src/components/Page";
import { corporateJourneys } from "../src/corporate-040";
import { searchDestinations } from "../src/corporate-directory";
import { recommendDiscovery } from "../src/lib/discovery-recommendation";

afterEach(cleanup);
const routes = [...searchDestinations.filter(item => !item.external).map(item => item.to), "/pricing", "/onboarding"];

describe("QS-EXPERIENCE-040 Corporate route and conversion qualification", () => {
  it("covers 40 audited routes and the additional Opportunities page", () => {
    expect(new Set(routes).size).toBe(41);
    expect(routes).toContain("/opportunities");
  });
  it.each(routes)("renders a single primary heading on %s", async path => {
    render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
    const heading = await screen.findByRole("heading", { level: 1 }, { timeout: 10000 });
    expect(heading.textContent?.trim()).not.toBe("");
    expect(screen.queryByText("This route is outside the map.")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
  it.each(Object.entries(corporateJourneys))("provides a distinct purposeful action for /%s", (path, journey) => {
    render(<MemoryRouter initialEntries={["/" + path]}><App /></MemoryRouter>);
    const hero = document.querySelector(".corporate-content-hero") as HTMLElement;
    expect(hero).toBeTruthy();
    expect(within(hero).getByRole("link", { name: journey.primary.label }).getAttribute("href")).toBe(journey.primary.to);
    expect(within(hero).getByRole("link", { name: journey.secondary.label + " →" }).getAttribute("href")).toBe(journey.secondary.to);
    expect(routes).toContain(journey.primary.to);
    expect(routes).toContain(journey.secondary.to);
  });
  it("preserves default actions when no route-specific journey exists", () => {
    render(<MemoryRouter initialEntries={["/unmapped"]}><ContentPage eyebrow="TEST" title="Test page" intro="Test content" /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Start with an assessment" }).getAttribute("href")).toBe("/assessment");
    expect(screen.getByRole("link", { name: "Explore the demonstration →" }).getAttribute("href")).toBe("/demo/experience");
  });
  it("preserves explicit fallback actions when no route-specific journey exists", () => {
    render(<MemoryRouter initialEntries={["/unmapped"]}><ContentPage eyebrow="TEST" title="Test page" intro="Test content" primaryAction={{label:"Contact us",to:"/contact"}} secondaryAction={{label:"Our platform",to:"/platform"}} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Contact us" }).getAttribute("href")).toBe("/contact");
    expect(screen.getByRole("link", { name: "Our platform →" }).getAttribute("href")).toBe("/platform");
  });
  it("uses all answers and preserves human review boundaries", () => {
    const a = recommendDiscovery("A clearer buying journey", "Checkout or transaction", "High-risk decisions");
    const b = recommendDiscovery("A clearer buying journey", "After the customer says yes", "Exceptions to policy");
    expect(a?.to).toBe("/build");
    expect(a?.journey).not.toBe(b?.journey);
    expect(a?.boundary).not.toBe(b?.boundary);
    expect(recommendDiscovery("A clearer buying journey", "", "")).toBeNull();
    render(<MemoryRouter initialEntries={["/product-discovery"]}><App /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /A clearer buying journey/ }));
    fireEvent.click(screen.getByRole("button", { name: /Checkout or transaction/ }));
    fireEvent.click(screen.getByRole("button", { name: /High-risk decisions/ }));
    expect(screen.getByRole("heading", { name: "Start with Build." })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Explore Build/ }).getAttribute("href")).toBe("/build");
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.queryByRole("heading", { name: "Start with Build." })).toBeNull();
  });
  it("offers a reviewed implementation path, without enabling checkout", () => {
    render(<MemoryRouter initialEntries={["/pricing?checkout=cancelled"]}><App /></MemoryRouter>);
    expect(screen.getByText(/does not establish whether a charge occurred/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Request an implementation review" }).getAttribute("href")).toBe("/apply");
    expect(screen.queryByRole("button", { name: /pay|checkout/i })).toBeNull();
  });
});
