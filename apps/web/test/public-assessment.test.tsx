// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(()=>({submit:vi.fn()}));
vi.mock("../src/lib/submissions",()=>({submit:fixture.submit,createSubmissionAttempt:()=>()=>"fixture-request"}));
vi.mock("../src/components/IntakeChallenge",()=>({IntakeChallenge:({onToken}:{onToken:(token:string)=>void})=><button type="button" onClick={()=>onToken("fixture-challenge")}>Verify fixture</button>}));
import { EdgeAssessment } from "../src/pages/EdgeAssessment";

describe("assessment conversion without live submission",()=>{
  it("blocks invalid URLs, retains answers on unconfirmed receipt, and passes a nested assessment object",async()=>{
    fixture.submit.mockResolvedValue({ok:false,reason:"unconfirmed",message:"Receipt not confirmed."});
    render(<EdgeAssessment/>);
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
    fill("https://example.invalid");advance();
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
    expect(fixture.submit).toHaveBeenCalledWith("assessment_requests",expect.objectContaining({assessment:expect.objectContaining({version:1,answers:expect.objectContaining({outcome:"More useful customer enquiries"}),report:expect.objectContaining({status:"human_review"})})}),"fixture-challenge","fixture-request");
  });
});
