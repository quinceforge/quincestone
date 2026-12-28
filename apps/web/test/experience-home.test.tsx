// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";

describe("QS-EXPERIENCE-001 public journeys", () => {
  it("changes Edge demonstration stages by keyboard without implying execution", () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    const tabs = screen.getByRole("tablist", { name: "Edge demonstration stages" });
    const understand = within(tabs).getByRole("tab", { name: "Understand" });
    understand.focus();
    fireEvent.keyDown(understand, { key: "End" });
    const route = within(tabs).getByRole("tab", { name: "Route" });
    expect(route.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(route);
    expect(screen.getByText(/No order, payment or supplier contact is executed/)).toBeTruthy();
    expect(screen.getByText(/No live customer data or executed actions/)).toBeTruthy();
  });
  it("routes selected business needs to contextual existing destinations", () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    const tabs = screen.getByRole("tablist", { name: "Business outcomes" });
    fireEvent.click(within(tabs).getByRole("tab", { name: "Organize business operations" }));
    const panel = screen.getByRole("tabpanel", { name: "Organize business operations" });
    expect(within(panel).getByRole("link", { name: /Start an assessment/ }).getAttribute("href")).toBe("/assessment");
    fireEvent.click(within(tabs).getByRole("tab", { name: "Launch or improve a store" }));
    expect(screen.getByRole("link", { name: /Explore commerce/i }).getAttribute("href")).toBe("/commerce");
  });
  it("retains the signature, direct commerce path and truthful trust messaging", () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Quincestone homepage overview" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Visit the Shop" }).getAttribute("href")).toBe("https://shop.quincestone.com");
    expect(screen.getByRole("link", { name: /Start a business conversation/ }).getAttribute("href")).toBe("/contact");
    expect(screen.getByRole("heading", { name: /Automation should know/ })).toBeTruthy();
  });
});
