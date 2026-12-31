// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App";
import { commercialTopic } from "../src/lib/commercial-enquiry";
import { corporateJourneys } from "../src/corporate-040";
import { editorial } from "../src/corporate-editorial";

afterEach(cleanup);
describe("QS-EXPERIENCE-040.5 editorial and commercial continuity",()=>{
  it.each(Object.entries(corporateJourneys).filter(([,j])=>["capability","industry"].includes(j.family)))("brings illustrative context into the %s hero without duplication",(path)=>{
    render(<MemoryRouter initialEntries={["/"+path]}><App/></MemoryRouter>);
    const example=screen.getByRole("complementary",{name:"Illustrative context"});
    expect(within(example).getByRole("heading",{name:editorial[path].heading})).toBeTruthy();
    expect(screen.getAllByText(editorial[path].scenario)).toHaveLength(1);
  });
  it.each([["/opportunities","Discuss product sourcing","Product sourcing enquiry","general"],["/opportunities","Discuss a partnership","Partnership enquiry","general"],["/deal","Discuss a commercial opportunity","Commercial proposal","discuss-implementation"]])("routes %s to context-aware, verification-protected enquiry",(path,action,heading,reason)=>{
    render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>);
    fireEvent.click(screen.getByRole("link",{name:new RegExp(action)}));
    expect(screen.getByRole("heading",{name:heading})).toBeTruthy();
    expect(screen.getByLabelText("Reason")).toHaveProperty("value",reason);
    expect(screen.getByLabelText("Tell us what you need")).toHaveProperty("value","");
    expect(screen.getByLabelText("Tell us what you need").getAttribute("aria-describedby")).toContain("commercial-enquiry-context");
    expect(screen.getByRole("button",{name:"Send enquiry"})).toHaveProperty("disabled",true);
  });
  it.each(["__proto__","constructor","toString","https://example.invalid","",null])("rejects unrecognized external topic %s",(value)=>{
    expect(commercialTopic(value)).toBeUndefined();
  });
  it.each(["/edge","/commerce","/business","/discover","/build","/operate","/scale"])("supports keyboard progression on %s",(path)=>{
    render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>);
    const tablist=screen.getByRole("tablist");
    const tabs=within(tablist).getAllByRole("tab");
    tabs[0].focus();
    fireEvent.keyDown(tabs[0],{key:"End"});
    expect(tabs.at(-1)?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs.at(-1));
    fireEvent.keyDown(tabs.at(-1)!,{key:"ArrowRight"});
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tabs[0]);
  });
});
