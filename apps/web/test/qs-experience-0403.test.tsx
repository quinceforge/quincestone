// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ submit: vi.fn() }));
vi.mock("../src/lib/submissions", async (original) => ({
  ...await original<typeof import("../src/lib/submissions")>(),
  submit: fixture.submit,
}));
vi.mock("../src/components/IntakeChallenge", () => ({ IntakeChallenge: ({onToken}:{onToken:(token:string)=>void}) => <button type="button" onClick={()=>onToken("fixture-challenge")}>Verify fixture</button> }));
import { FormPage } from "../src/pages/Forms";
import { App } from "../src/App";
import { groups, industries } from "../src/corporate-directory";
import { editorial } from "../src/corporate-editorial";

afterEach(() => { cleanup(); vi.restoreAllMocks(); fixture.submit.mockReset(); });

describe("QS-EXPERIENCE-040.3 conversion paths (isolated fixtures)", () => {
  it.each([["/platform",groups[0].items.slice(1)],["/industries",industries]] as const)("exposes every destination in the %s directory", (route, items) => {
    render(<MemoryRouter initialEntries={[route]}><App/></MemoryRouter>);
    const directory = document.querySelector(".qs043-directory") as HTMLElement;
    expect(directory).toBeTruthy();
    expect(within(directory).getAllByRole("link").map(link=>link.getAttribute("href"))).toEqual(items.map(item=>item.to));
    fireEvent.click(within(directory).getAllByRole("link")[0]);
    expect(document.querySelector(".qs043-directory")).toBeNull();
  });

  it.each(Object.keys(editorial))("has a meaningful next action in the %s editorial section", path => {
    render(<MemoryRouter initialEntries={["/"+path]}><App/></MemoryRouter>);
    const brief = screen.getByRole("region",{name:"Practical context"});
    const links = within(brief).getAllByRole("link").map(link=>link.getAttribute("href"));
    expect(links.some(to=>["/apply","/assessment","/contact"].includes(to ?? ""))).toBe(true);
  });

  it("keeps contact and implementation state separate, rejects non-web URLs, preserves an unconfirmed request and shows only a confirmed receipt", async () => {
    const clock = vi.spyOn(Date,"now").mockReturnValue(10000);
    render(<MemoryRouter initialEntries={["/contact"]}><Link to="/apply">Switch to implementation</Link><Link to="/contact">Switch to contact</Link><Routes><Route path="/contact" element={<FormPage kind="contact_messages"/>}/><Route path="/apply" element={<FormPage kind="implementation_applications"/>}/></Routes></MemoryRouter>);
    const fill = (label:string,value:string) => fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fill("Name","Contact fixture");
    fireEvent.click(screen.getByRole("button",{name:"Verify fixture"}));
    fireEvent.click(screen.getByRole("link",{name:"Switch to implementation"}));
    expect(screen.getByLabelText("Name")).toHaveProperty("value","");
    expect(screen.queryByLabelText("Reason")).toBeNull();
    const send=screen.getByRole("button",{name:"Send for implementation review"});
    expect(send).toHaveProperty("disabled",true);
    fill("Name","Implementation fixture");
    fill("Email","fixture@example.invalid");
    fill("Tell us what you need","A fictional implementation request.");
    fill("Website","ftp://example.invalid");
    fireEvent.click(screen.getByRole("button",{name:"Verify fixture"}));
    clock.mockReturnValue(15000);
    fireEvent.click(send);
    await waitFor(()=>expect(screen.getByRole("alert").textContent).toContain("HTTP or HTTPS"));
    expect(fixture.submit).not.toHaveBeenCalled();
    fill("Website","https://example.invalid");
    fixture.submit.mockResolvedValueOnce({ok:false,reason:"unconfirmed",message:"Receipt not confirmed."});
    fireEvent.click(send);
    await waitFor(()=>expect(screen.getByRole("status").textContent).toContain("Receipt not confirmed."));
    expect(screen.getByLabelText("Name")).toHaveProperty("value","Implementation fixture");
    expect(send).toHaveProperty("disabled",true);
    fixture.submit.mockResolvedValueOnce({ok:true,reference:"fixture-reference"});
    fireEvent.click(screen.getByRole("button",{name:"Verify fixture"}));
    fireEvent.click(send);
    await waitFor(()=>expect(screen.getByRole("status").textContent).toContain("fixture-reference"));
    expect(fixture.submit.mock.calls[0][0]).toBe("implementation_applications");
    expect(fixture.submit.mock.calls[1]).toEqual(fixture.submit.mock.calls[0]);
    expect(screen.queryByLabelText("Name")).toBeNull();
    fireEvent.click(screen.getByRole("link",{name:"Switch to contact"}));
    expect(screen.getByLabelText("Name")).toHaveProperty("value","");
    expect(screen.getByLabelText("Reason")).toHaveProperty("value","general");
    const contactSend = screen.getByRole("button",{name:"Send enquiry"});
    expect(contactSend).toHaveProperty("disabled",true);
    fill("Name","Contact fixture");
    fill("Email","contact@example.invalid");
    fill("Tell us what you need","A fictional contact request.");
    fill("Reason","discuss-implementation");
    clock.mockReturnValue(19000);
    fixture.submit.mockResolvedValueOnce({ok:true,reference:"contact-reference"});
    fireEvent.click(screen.getByRole("button",{name:"Verify fixture"}));
    fireEvent.click(contactSend);
    await waitFor(()=>expect(screen.getByRole("status").textContent).toContain("contact-reference"));
    expect(fixture.submit.mock.calls[2][0]).toBe("contact_messages");
    expect(fixture.submit.mock.calls[2][1].contact_reason).toBe("discuss-implementation");
  });
});
