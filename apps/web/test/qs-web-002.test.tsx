// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../src/App";

afterEach(cleanup);
function home(){render(<MemoryRouter><App/></MemoryRouter>);}
describe("QS-WEB-002 Corporate gateway and chrome",()=>{
  it("provides a clear primary journey and preserves the approved image and separate Shop domain",()=>{
    home();
    const hero=screen.getByRole("region",{name:"Build better businesses. Create lasting value."});
    expect(within(hero).getByRole("link",{name:"Start an assessment"}).getAttribute("href")).toBe("/assessment");
    expect(hero.querySelector('img[src="/experience/institutional-motion.webp"]')).toBeTruthy();
    const main=screen.getByRole("main");
    expect(within(main).getByRole("link",{name:"Visit the Shop"}).getAttribute("href")).toBe("https://shop.quincestone.com");
    expect(within(main).getByRole("link",{name:"Try the demonstration"}).getAttribute("href")).toBe("/demo/experience");
    expect(within(main).getByText(/Fictional demonstration/)).toBeTruthy();
    expect(within(main).getAllByRole("heading",{level:1})).toHaveLength(1);
  });
  it("closes a desktop disclosure on Escape and outside pointer, restoring focus on Escape",()=>{
    home();
    const nav=screen.getByRole("navigation",{name:"Primary navigation"});
    const button=within(nav).getByRole("button",{name:"Platform"});
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(window,{key:"Escape"});
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByRole("main"));
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });
  it("keeps the closed mobile menu out of the accessibility tree and clears search when closed",()=>{
    home();
    const button=screen.getByRole("button",{name:"Open menu"});
    const panel=document.getElementById("mobile-panel")!;
    expect(panel.hidden).toBe(true);
    fireEvent.click(button);
    expect(panel.hidden).toBe(false);
    const input=within(panel).getByLabelText("Search Quincestone");
    fireEvent.change(input,{target:{value:"opportunities"}});
    expect(within(panel).getByRole("link",{name:"Opportunities"}).getAttribute("href")).toBe("/opportunities");
    fireEvent.keyDown(window,{key:"Escape"});
    expect(panel.hidden).toBe(true);
    fireEvent.click(button);
    expect(within(panel).getByDisplayValue("")).toBe(within(panel).getByLabelText("Search Quincestone"));
  });
});
