// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShopEliteCollection, ShopEliteCompare, ShopEliteHome, ShopEliteProduct, ShopEliteSearch } from "./views/ShopElite";
import { ShopCartExperience } from "./views/ShopExperience";
import { addToCart, readCart, writeCart } from "./lib/cart";
import {money} from "./lib/catalog";

const mock = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], error: false, calls: [] as number[], failPage: -1 }));
vi.mock("./lib/navigation", () => ({
  ShopLink: ({ to, children, ...props }: Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {to:string}) => <a href={to} {...props}>{children}</a>,
  useShopParams: () => ({}),
}));
vi.mock("./lib/supabase", () => ({ supabase: { from: () => ({ select: () => {
  const builder={order:()=>builder,range:(start:number,end:number)=>{
    mock.calls.push(start);
    return Promise.resolve({data:mock.error||mock.failPage===start?null:mock.rows.slice(start,end+1),error:mock.error||mock.failPage===start?{message:"test"}:null});
  }};
  return builder;
}}) } }));


// Test fixtures only; they never exist in the public catalog or deployment.
function row(id:string, slug:string, name:string, collection:string, currency:string, price:number, variant_id:string) {
  return {id,slug,name,collection,currency,price_amount:price,variant_id,sku:variant_id,option_values:{size:"Standard"},description:"Test fixture description",content_short_description:"Test fixture",specs:[{label:"Materials",value:"Steel"}],media_id:null,asset_url:null};
}
const drive = row("test-a","fixture-drive","Drive fixture","drive","USD",1000,"test-v1");
const home = row("test-b","fixture-home","Home fixture","home","EUR",1800,"test-v2");
beforeEach(()=>{mock.rows=[];mock.error=false;mock.calls=[];mock.failPage=-1;localStorage.clear();sessionStorage.clear();});
afterEach(cleanup);
describe("QS-SHOP-002 commerce interactions",()=>{
  it("keeps all five departments discoverable without invented products",async()=>{
    render(<ShopEliteHome/>);
    for(const name of ["Drive","Home","Pet","Travel","Work"]) expect(screen.getByRole("link",{name:new RegExp(name,"i")})).toBeTruthy();
    expect(await screen.findByText("No published products yet.")).toBeTruthy();
  });
  it("filters published listings by department, text and currency consistently",async()=>{
    mock.rows=[drive,home,{...drive,variant_id:"test-v3",currency:"GBP"}];
    render(<ShopEliteCollection collection="products"/>);
    await screen.findByRole("link",{name:/Drive fixture/});
    expect(screen.getByRole("link",{name:/Home fixture/})).toBeTruthy();
    const currency=screen.getByLabelText("Currency");
    expect(within(currency).getByRole("option",{name:"GBP"})).toBeTruthy();
    fireEvent.change(currency,{target:{value:"GBP"}});
    expect(screen.getByRole("link",{name:/Drive fixture/})).toBeTruthy();
    expect(screen.queryByRole("link",{name:/Home fixture/})).toBeNull();
    fireEvent.change(currency,{target:{value:"EUR"}});
    expect(screen.queryByRole("link",{name:/Drive fixture/})).toBeNull();
    expect(screen.getByRole("link",{name:/Home fixture/})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Clear filters"}));
    fireEvent.change(screen.getByLabelText("Search products"),{target:{value:"missing"}});
    expect(screen.getByText("No matching products.")).toBeTruthy();
  });
  it("returns actual unavailable state instead of fake zero-result success",async()=>{
    mock.error=true;
    render(<ShopEliteSearch/>);
    fireEvent.change(screen.getByRole("searchbox"),{target:{value:"travel"}});
    expect(await screen.findByText("Search is temporarily unavailable.")).toBeTruthy();
  });
  it("compares published specifications rather than fabricated ones",async()=>{
    mock.rows=[drive,home];
    render(<ShopEliteCompare/>);
    fireEvent.click(await screen.findByRole("checkbox",{name:"Drive fixture"}));
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByText("Steel")).toBeTruthy();
    expect(screen.getAllByText("Not provided").length).toBeGreaterThan(0);
  });
  it("adds an approved fixture variant to the bag and reports feedback",async()=>{
    mock.rows=[drive];
    render(<ShopEliteProduct slug="fixture-drive"/>);
    fireEvent.click(await screen.findByRole("button",{name:"Add to bag"}));
    expect(screen.getByText("Added to your bag.")).toBeTruthy();
    expect(readCart()).toEqual([{variantId:"test-v1",quantity:1}]);
  });
  it("requires explicit variant choice, supports quantities and never adds unpriced variants",async()=>{
    mock.rows=[drive,{...drive,variant_id:"test-v3",price_amount:2000,option_values:{finish:"Graphite"}},{...drive,variant_id:"test-v4",price_amount:null,option_values:{finish:"Unpriced"}}];
    render(<ShopEliteProduct slug="fixture-drive"/>);
    expect((await screen.findByRole("button",{name:"Choose an option"}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio",{name:/Unpriced/i}));
    expect((screen.getByRole("button",{name:"Purchase unavailable"}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio",{name:/Graphite/i}));
    fireEvent.change(screen.getByLabelText("Quantity"),{target:{value:"3"}});
    fireEvent.click(screen.getByRole("button",{name:"Add to bag"}));
    expect(readCart()).toEqual([{variantId:"test-v3",quantity:3}]);
    expect(addToCart("test-v3",18)).toMatch(/maximum quantity/);
    expect(readCart()).toEqual([{variantId:"test-v3",quantity:3}]);
  });
  it("reads across page boundaries, and never presents partial data as a complete catalogue",async()=>{
    mock.rows=Array.from({length:251},(_,i)=>({...drive,id:`fixture-${i}`,slug:`fixture-${i}`,name:`Fixture ${i}`,variant_id:`v-${i}`}));
    render(<ShopEliteSearch/>);
    fireEvent.change(screen.getByRole("searchbox"),{target:{value:"Fixture 250"}});
    expect(await screen.findByRole("link",{name:/Fixture 250/})).toBeTruthy();
    expect(mock.calls).toEqual([0,250]);
    cleanup();mock.failPage=250;
    render(<ShopEliteSearch/>);
    fireEvent.change(screen.getByRole("searchbox"),{target:{value:"Fixture 0"}});
    expect(await screen.findByText("Search is temporarily unavailable.")).toBeTruthy();
    expect(screen.queryByRole("link",{name:/Fixture 0/})).toBeNull();
    mock.failPage=-1;fireEvent.click(screen.getByRole("button",{name:"Retry catalog"}));
    expect(await screen.findByRole("link",{name:/Fixture 0/})).toBeTruthy();
  });
  it("formats minor units without treating yen as cents",()=>{
    expect(money(1250,"USD")).toMatch(/12.50/);
    expect(money(1250,"JPY")).toMatch(/1,250/);
    expect(money(1250,"KWD")).toMatch(/1.250/);
    expect(money(500,"ISK")).toMatch(/5/);
  });
  it("caps local quantity and rejects malformed browser bag records",()=>{
    localStorage.setItem("qs-commerce-cart",JSON.stringify([{variantId:"test-v1",quantity:19},{variantId:"test-v1",quantity:7},{variantId:"bad",quantity:-3}]));
    expect(readCart()).toEqual([{variantId:"test-v1",quantity:20}]);
    expect(addToCart("test-v1")).toMatch(/maximum quantity/);
  });
  it("requires separate checkout for mixed currencies and permits removal",async()=>{
    mock.rows=[drive,home];writeCart([{variantId:"test-v1",quantity:1},{variantId:"test-v2",quantity:1}]);
    render(<ShopCartExperience/>);
    expect(await screen.findByText(/different currencies need separate checkouts/i)).toBeTruthy();
    const checkout=screen.getByRole("button",{name:"Continue to secure checkout"}) as HTMLButtonElement;
    expect(checkout.disabled).toBe(true);
    fireEvent.click(screen.getAllByRole("button",{name:"Remove"})[1]);
    expect(checkout.disabled).toBe(false);
    expect(screen.getByText("Estimated product subtotal")).toBeTruthy();
  });
});
