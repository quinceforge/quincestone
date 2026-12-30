// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
const fixture=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock("../src/lib/supabase",()=>({supabase:{functions:{invoke:fixture.invoke}}}));
import { DemoExperience } from "../src/pages/DemoExperience";
import { DemoOperations } from "../src/pages/DemoOperations";
import type { IntelligenceTrace } from "../src/lib/intelligence/contracts";
const message="A fictional roof needs inspection.";
const trace: IntelligenceTrace={
  traceId:"fixture-trace",mode:"demo",tenant:"northstone-roofing-demo",input:{message},
  intent:{primary:"Fixture inspection",confidence:.8,urgency:"routine",entities:{},ambiguity:[],clarificationRequired:true},
  context:{serviceLocation:null,serviceAreaEligible:null,urgency:"routine",propertyType:null,damageType:null,timeline:null,contactReady:false,schedulingIntent:false,businessHours:"unknown"},
  qualification:{status:"review",reasonCodes:["fixture"],nextRequiredInformation:["location"]},
  knowledge:{tenant:"northstone-roofing-demo",version:"fixture",matches:[]},
  policy:{decisions:[{id:"fixture-policy",result:"review",explanation:"Human review required.",constraint:null}]},
  workflow:{name:"Fixture workflow"},escalation:{required:true,reason:"Fixture review",priority:"routine",safeNextAction:"Review"},
  outcome:{status:"pending",summary:"Fixture only; no action executed."},
  timing:{total:8,intent:1,context:1,qualification:1,knowledge:1,policy:1,workflow:1,escalation:1,outcome:1}
};
afterEach(()=>{cleanup();sessionStorage.clear();fixture.invoke.mockReset();});
function renderDemo(){
  return render(<MemoryRouter initialEntries={["/demo/experience"]}><Routes><Route path="/demo/experience" element={<DemoExperience/>}/><Route path="/demo/operations" element={<DemoOperations/>}/></Routes></MemoryRouter>);
}
describe("QS-EXPERIENCE-040.4 bounded sandbox journey",()=>{
  it("keeps the fiction and privacy notice associated and sends only the fixed demo tenant, then inspects and clears the session trace",async()=>{
    fixture.invoke.mockResolvedValueOnce({data:{trace},error:null});
    renderDemo();
    const input=screen.getByRole("textbox",{name:"What would a customer say?"});
    expect(input.getAttribute("aria-describedby")).toBe("demo-safety");
    expect(document.getElementById("demo-safety")?.textContent).toContain("Never enter real customer or confidential information");
    fireEvent.change(input,{target:{value:"  "}});
    const run=screen.getByRole("button",{name:/Run Quincestone/});
    expect(run).toHaveProperty("disabled",true);
    fireEvent.change(input,{target:{value:message}});
    fireEvent.click(run);
    await waitFor(()=>expect(screen.getByRole("heading",{name:"Fixture inspection"})).toBeTruthy());
    expect(fixture.invoke).toHaveBeenCalledWith("edge-intelligence",{body:{mode:"demo",tenant:"northstone-roofing-demo",message}});
    fireEvent.click(screen.getByRole("link",{name:"Open operations desk"}));
    await waitFor(()=>expect(screen.getByRole("heading",{name:"Fixture inspection"})).toBeTruthy());
    expect(screen.getByText(/Human review required/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Clear demo traces"}));
    expect(screen.getByRole("heading",{name:"No runtime traces yet."})).toBeTruthy();
    expect(sessionStorage.getItem("quincestone-demo-traces")).toBeNull();
  });
  it("fails closed on an invalid response and retains the fictional input",async()=>{
    fixture.invoke.mockResolvedValueOnce({data:{trace:{...trace,tenant:"unexpected"}},error:null});
    renderDemo();
    const input=screen.getByRole("textbox",{name:"What would a customer say?"});
    fireEvent.change(input,{target:{value:message}});
    fireEvent.click(screen.getByRole("button",{name:/Run Quincestone/}));
    await waitFor(()=>expect(screen.getByRole("alert").textContent).toContain("invalid trace"));
    expect(input).toHaveProperty("value",message);
    expect(sessionStorage.getItem("quincestone-demo-traces")).toBeNull();
  });
});
