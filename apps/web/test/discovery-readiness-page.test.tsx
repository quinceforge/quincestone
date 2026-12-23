// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DiscoveryReadiness } from "../src/pages/DiscoveryReadiness";
import { buildFreeSummary, validateFeed } from "../src/lib/discovery-readiness";
const { rpc } = vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("../src/lib/supabase",()=>({isSupabaseConfigured:true,supabase:{rpc}}));
const reference = "11111111-1111-4111-8111-111111111111";
const invitation = "a".repeat(64);
afterEach(()=>{rpc.mockReset();vi.unstubAllGlobals()});
function fill(withInvitation = true) {
  render(<MemoryRouter><DiscoveryReadiness/></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Your name"),{target:{value:"Pilot Tester"}});
  fireEvent.change(screen.getByLabelText("Work email"),{target:{value:"pilot@example.com"}});
  fireEvent.change(screen.getByLabelText("Business name"),{target:{value:"Example merchant"}});
  fireEvent.change(screen.getByLabelText("Product JSONL"),{target:{value:'{"item_id":"PRIVATE_SAMPLE_DO_NOT_TRANSMIT"}'}});
  if (withInvitation) fireEvent.change(screen.getByLabelText("Private invitation code"),{target:{value:invitation}});
  fireEvent.click(screen.getByRole("checkbox"));
}
describe("discovery request",()=>{
  it("requires an invitation before submission even with business details and consent",()=>{
    fill(false);
    expect(screen.getByRole("button",{name:"Request human review"}).hasAttribute("disabled")).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("retains inputs after an invalid, used, or expired invitation response",async()=>{
    vi.stubGlobal("crypto",{randomUUID:()=>reference});
    rpc.mockResolvedValue({data:null,error:{code:"PT403"}});
    fill(); fireEvent.click(screen.getByRole("button",{name:"Request human review"}));
    await screen.findByRole("alert");
    expect(screen.getByRole("alert").textContent).toContain("invitation is unavailable");
    expect(screen.getByDisplayValue("Example merchant")).toBe(screen.getByLabelText("Business name"));
    expect(screen.queryByText("Review requested.")).toBeNull();
  });
  it("retains inputs on failure and reuses the same request id on retry",async()=>{
    vi.stubGlobal("crypto",{randomUUID:()=>reference});
    rpc.mockResolvedValueOnce({data:null,error:{message:"unavailable"}}).mockResolvedValueOnce({data:reference,error:null});
    fill();
    fireEvent.click(screen.getByRole("button",{name:"Request human review"}));
    await screen.findByRole("alert");
    expect(screen.getByDisplayValue("Example merchant")).toBe(screen.getByLabelText("Business name"));
    fireEvent.click(screen.getByRole("button",{name:"Request human review"}));
    await screen.findByText("Review requested.");
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[0][1].request_id).toBe(rpc.mock.calls[1][1].request_id);
    expect(JSON.stringify(rpc.mock.calls[0][1])).not.toContain("PRIVATE_SAMPLE_DO_NOT_TRANSMIT");
    expect(rpc.mock.calls[0][0]).toBe("submit_discovery_readiness");
    expect(rpc.mock.calls[0][1].pilot_token).toBe(invitation);
    expect(rpc.mock.calls[0][1].payload).not.toHaveProperty("pilot_token");
  });
  it("retains inputs and explains a server-enforced intake limit",async()=>{
    vi.stubGlobal("crypto",{randomUUID:()=>reference});
    rpc.mockResolvedValue({data:null,error:{code:"PT429"}});
    fill();fireEvent.click(screen.getByRole("button",{name:"Request human review"}));
    await screen.findByRole("alert");
    expect(screen.getByRole("alert").textContent).toContain("intake limit");
    expect(screen.getByDisplayValue("Example merchant")).toBe(screen.getByLabelText("Business name"));
    expect(screen.queryByText("Review requested.")).toBeNull();
  });
  it("explains a combined review evidence limit without clearing inputs",async()=>{
    vi.stubGlobal("crypto",{randomUUID:()=>reference});
    rpc.mockResolvedValue({data:null,error:{code:"PT422"}});
    fill();fireEvent.click(screen.getByRole("button",{name:"Request human review"}));
    await screen.findByRole("alert");
    expect(screen.getByRole("alert").textContent).toContain("Combined evidence is too long");
    expect(screen.getByDisplayValue("Example merchant")).toBe(screen.getByLabelText("Business name"));
    expect(screen.queryByText("Review requested.")).toBeNull();
  });
  it.each([null,"------------------------------------","22222222-2222-4222-8222-222222222222"])("does not report success from an absent, malformed or mismatched reference %s",async(data)=>{
    vi.stubGlobal("crypto",{randomUUID:()=>reference});
    rpc.mockResolvedValue({data,error:null});
    fill();fireEvent.click(screen.getByRole("button",{name:"Request human review"}));
    await waitFor(()=>expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.queryByText("Review requested.")).toBeNull();
  });
});

describe("free readiness summary",()=>{
  it("generates a local result without contact details, consent or a database request",()=>{
    render(<MemoryRouter><DiscoveryReadiness/></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Product JSONL"),{target:{value:'{"item_id":"PRIVATE_SAMPLE"}'}});
    fireEvent.click(screen.getByRole("button",{name:"Show free summary"}));
    const summary=screen.getByLabelText("Your local summary (select and copy)");
    const expected=buildFreeSummary({},validateFeed('{"item_id":"PRIVATE_SAMPLE"}'));
    expect(expected).toContain("Inspect and document");
    expect(expected).not.toContain("PRIVATE_SAMPLE");
    expect(screen.getByDisplayValue(expected,{normalizer:value=>value})).toBe(summary);
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.getByRole("button",{name:"Request human review"}).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button",{name:"Hide free summary"}));
    expect(screen.queryByLabelText("Your local summary (select and copy)")).toBeNull();
  });
});
