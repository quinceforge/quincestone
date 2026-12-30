// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(()=>({submit:vi.fn()}));
vi.mock("../src/lib/submissions",async(importOriginal)=>({...await importOriginal<typeof import("../src/lib/submissions")>(),submit:fixture.submit,createSubmissionAttempt:()=>()=>"fixture-request"}));
vi.mock("../src/components/IntakeChallenge",()=>({IntakeChallenge:({onToken}:{onToken:(token:string)=>void})=><button type="button" onClick={()=>onToken("fixture-challenge")}>Verify fixture</button>}));
import { EdgeAssessment } from "../src/pages/EdgeAssessment";

describe("assessment conversion without live submission",()=>{
  it("blocks invalid URLs, accepts an intentionally blank website, retries unconfirmed intake, and shows only a receipt",async()=>{
    fixture.submit.mockResolvedValue({ok:false,reason:"unconfirmed",message:"Receipt not confirmed."});
    render(<MemoryRouter><EdgeAssessment/></MemoryRouter>);
    fireEvent.click(screen.getByRole("button",{name:"Begin assessment"}));
    const advance=()=>fireEvent.click(screen.getByRole("button",{name:/Continue/}));
    const fill=(value:string)=>fireEvent.change(screen.getByRole("textbox"),{target:{value}});
    fill("F");
    expect(screen.getByRole("button",{name:/Continue/})).toHaveProperty("disabled",true);
    fill("Fixture user");advance();
    fill("fixture@example.invalid");advance();
    fill("Fixture organization");advance();
    fill("invalid");
    expect(screen.getByRole("button",{name:/Continue/})).toHaveProperty("disabled",true);
    fill("");advance();
    for(const option of ["We do not have a website yet.","Referrals / word of mouth","Response time is too slow."]){
      fireEvent.click(screen.getByRole("button",{name:(name)=>name.startsWith(option)}));advance();
    }
    for(const value of ["Service location","Approved operating guidance","Owner approval"]){fill(value);advance();}
    fill("More useful customer enquiries");
    fireEvent.click(screen.getByRole("button",{name:"Verify fixture"}));
    fireEvent.click(screen.getByRole("button",{name:/Send for human review/}));
    await waitFor(()=>expect(screen.getByRole("alert").textContent).toContain("Receipt not confirmed."));
    expect(screen.getByRole("textbox")).toHaveProperty("value","More useful customer enquiries");
    expect(screen.getByRole("link",{name:"Email Quincestone"}).getAttribute("href")).toBe("mailto:hello@quincestone.com");
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    expect(fixture.submit).toHaveBeenCalledWith("assessment_requests",expect.objectContaining({assessment:{version:1,answers:expect.objectContaining({website:"",outcome:"More useful customer enquiries"})}}),"fixture-challenge","fixture-request");
    const sent=fixture.submit.mock.calls[0][1];
    expect(sent.assessment).not.toHaveProperty("report");
    fixture.submit.mockResolvedValueOnce({ok:true,reference:"fixture-request"});
    fireEvent.click(screen.getByRole("button",{name:"Verify fixture"}));
    fireEvent.click(screen.getByRole("button",{name:/Send for human review/}));
    await waitFor(()=>expect(screen.getByText("Awaiting human review")).toBeTruthy());
    expect(screen.getByText("Reference fixture-request")).toBeTruthy();
    expect(screen.getByRole("link",{name:"Understand the next step"}).getAttribute("href")).toBe("/pricing");
    expect(screen.getByRole("link",{name:/Contact Quincestone/}).getAttribute("href")).toBe("/contact");
    expect(screen.queryByText(/High opportunity|Clear opportunity|Foundational opportunity|PRELIMINARY SIGNAL/)).toBeNull();
    expect(fixture.submit).toHaveBeenCalledTimes(2);
    expect(fixture.submit.mock.calls[1]).toEqual(fixture.submit.mock.calls[0]);
  });
});
