// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import { groups, publicDestinations } from "../src/corporate-directory";
import { editorial, preparation } from "../src/corporate-editorial";
describe("QS-PROD-015 Corporate acceptance",()=>{
  it("has exactly the canonical indexable destinations and no private or demo sitemap entries",()=>{
    const sitemap=readFileSync("public/sitemap-canonical.xml","utf8");
    const actual=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
    const expected=publicDestinations.filter(item=>!item.external).map(item=>"https://www.quincestone.com"+item.to);
    expect(actual.sort()).toEqual(expected.sort());
    expect(readFileSync("public/sitemap.xml","utf8")).toBe(sitemap);
  });
  it("preserves exact Git blob bytes for all four cinematic images",()=>{
    const expected={"edge-precision.webp":"7ec0504f4843627c596304f81c6b969e9f8e5bef","deals-structured.webp":"6ed286022f715a35af940bf0084dc6513178e3e7","opportunities-horizon.webp":"b7a040283e111c417cf6d541be19dced6014b3ae","assessment-clarity.webp":"03f2ebff84d58d6854e0e2f9cb6efcead4637d28"};
    for(const [name,sha] of Object.entries(expected)){
      const buf=readFileSync("public/experience/"+name);
      expect(createHash("sha1").update("blob "+buf.length+"\0").update(buf).digest("hex")).toBe(sha);
    }
  });
  it("contains the bounded original concept assets without altering approved originals",()=>{
    const assets={"institutional-motion.webp":"1e1d6930bb2f0e9c848b655847852833f6a25db7506d251294c1d25825d84820","business-workspace.webp":"f68aef9e2efcc2b59b75d6eee07383e5c741111492e0cab342e2db30b1a62959"};
    for(const [name,sha] of Object.entries(assets)){
      const buf=readFileSync("public/experience/"+name);
      expect(createHash("sha256").update(buf).digest("hex")).toBe(sha);
      expect(buf.length).toBeLessThan(100*1024);
    }
    render(<MemoryRouter><App/></MemoryRouter>);
    expect(document.querySelector('img[src="/experience/institutional-motion.webp"]')).toBeTruthy();
    const directory=screen.getByText("Browse by department").closest("div")!;
    for(const department of ["Drive","Home","Pet","Travel","Work"])expect(within(directory).getByText(department)).toBeTruthy();
  });
  it("exposes all four navigation groups and the full search catalogue, not an account menu",()=>{
    render(<MemoryRouter><App/></MemoryRouter>);
    expect(screen.getAllByRole("region",{name:"Build better businesses. Create lasting value."})).toHaveLength(1);
    expect(screen.getByRole("region",{name:"Quincestone identity"})).toBeTruthy();
    const nav=screen.getByRole("navigation",{name:"Primary navigation"});
    for(const group of groups)expect(within(nav).getByRole("button",{name:group.label})).toBeTruthy();
    expect(screen.queryByRole("link",{name:"Account"})).toBeNull();
    expect(screen.queryByRole("link",{name:"Create account"})).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:/^Search$/}));
    fireEvent.change(screen.getByLabelText("Search Quincestone",{selector:"#site-search"}),{target:{value:"opportunities"}});
    const results=document.getElementById("corporate-search")!;
    expect(within(results).getByRole("link",{name:/^Opportunities /}).getAttribute("href")).toBe("/opportunities");
    fireEvent.click(within(results).getByRole("link",{name:/^Opportunities /}));
    expect(screen.getByRole("heading",{level:1,name:"Explore what is commercially possible."})).toBeTruthy();
  });
  it("keeps one assessment destination at the end of the Scale journey",()=>{
    render(<MemoryRouter initialEntries={["/scale"]}><App/></MemoryRouter>);
    const next=screen.getByText("NEXT IN THE MODEL").closest("section")!;
    expect(within(next).getAllByRole("link")).toHaveLength(1);
    expect(within(next).getByRole("link").getAttribute("href")).toBe("/assessment");
  });
  it("provides concrete editorial context for all pillar and generic routes",()=>{
    expect(Object.keys(editorial)).toHaveLength(22);
    expect(Object.keys(preparation).sort()).toEqual(Object.keys(editorial).sort());
    const paths=new Set(publicDestinations.map(item=>item.to).concat(["/demo/experience","/demo/operations"]));
    for(const guide of Object.values(preparation)){
      expect(guide.question.endsWith("?")).toBe(true);
      expect(guide.context.length).toBeGreaterThan(40);
      expect(paths.has(guide.next)).toBe(true);
    }
    for(const item of Object.values(editorial)){
      expect(item.outputs.length).toBeGreaterThanOrEqual(3);
      for(const path of item.related)expect(paths.has(path)).toBe(true);
    }
  });
  it("connects the selected Edge tab to its accessible panel and supports arrow focus",()=>{
    render(<MemoryRouter initialEntries={["/edge"]}><App/></MemoryRouter>);
    const tabs=screen.getAllByRole("tab");
    expect(tabs.filter(tab=>tab.tabIndex===0)).toHaveLength(1);
    tabs[0].focus();
    fireEvent.keyDown(tabs[0],{key:"ArrowRight"});
    expect(document.activeElement).toBe(tabs[1]);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].tabIndex).toBe(0);
    const panel=screen.getByRole("tabpanel");
    expect(panel.id).toBe(tabs[1].getAttribute("aria-controls"));
    expect(panel.getAttribute("aria-labelledby")).toBe(tabs[1].id);
  });
  it("excludes missing routes from indexing and restores index metadata on home",()=>{
    render(<MemoryRouter initialEntries={["/not-a-page"]}><App/></MemoryRouter>);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex,nofollow");
    fireEvent.click(screen.getByRole("link",{name:"Return home"}));
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("index,follow");
  });
});
