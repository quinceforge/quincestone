// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Link, MemoryRouter } from "react-router-dom";
import { Onboarding } from "../src/pages/Onboarding";
import { parsePaymentState } from "../src/lib/payment-verification";

const first = "cs_test_1234567890";
const second = "cs_test_0987654321";
const response = (data: unknown, ok = true) => ({ ok, json: async () => data });
const fixture = () => render(<MemoryRouter initialEntries={["/onboarding?session_id=" + first]}>
  <Link to={"/onboarding?session_id=" + second}>Different session</Link><Onboarding/>
</MemoryRouter>);

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("minimal payment session status", () => {
  it.each([null, [], {}, {state:"paid",paid:false}, {state:"processing",paid:true}, {state:"expired",paid:true}, {state:"paid",paid:"true"}, {state:"unknown",paid:false}])("rejects malformed or contradictory status %p", data => {
    expect(parsePaymentState(data)).toBeNull();
  });
  it("returns only the minimal state, not owner or report data", () => {
    expect(parsePaymentState({state:"paid",paid:true,owner:"untrusted",report:"private"})).toEqual({state:"paid",paid:true});
  });
  it("does not display a previous paid result for a different session", async () => {
    let resolveSecond!: (v: ReturnType<typeof response>) => void;
    const pending = new Promise<ReturnType<typeof response>>(resolve => { resolveSecond = resolve; });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response({state:"paid",paid:true})).mockReturnValueOnce(pending));
    fixture();
    await screen.findByRole("heading",{name:"Stripe reports this session paid."});
    expect(screen.getByText(/does not establish ownership/)).toBeTruthy();
    fireEvent.click(screen.getByRole("link",{name:"Different session"}));
    expect(screen.queryByRole("heading",{name:"Stripe reports this session paid."})).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Checking secure payment status");
    await act(async () => { resolveSecond(response({state:"processing",paid:false})); });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("not been confirmed"));
  });
  it("ignores an old delayed paid response after navigation", async () => {
    let resolveFirst!: (v: ReturnType<typeof response>) => void;
    const pending = new Promise<ReturnType<typeof response>>(resolve => { resolveFirst = resolve; });
    vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(response({state:"expired",paid:false})));
    fixture();
    fireEvent.click(screen.getByRole("link",{name:"Different session"}));
    await screen.findByRole("heading",{name:"This checkout session has expired."});
    await act(async () => { resolveFirst(response({state:"paid",paid:true})); });
    expect(screen.getByRole("heading",{name:"This checkout session has expired."})).toBeTruthy();
    expect(screen.queryByRole("heading",{name:"Stripe reports this session paid."})).toBeNull();
  });
  it("rejects contradictory responses and does not display provider error contents", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response({state:"paid",paid:false})).mockResolvedValueOnce(response({error:"private provider detail"},false)));
    fixture();
    await screen.findByRole("alert");
    expect(screen.queryByRole("heading",{name:"Stripe reports this session paid."})).toBeNull();
    fireEvent.click(screen.getByRole("link",{name:"Different session"}));
    await screen.findByRole("alert");
    expect(screen.queryByText("private provider detail")).toBeNull();
  });
});
