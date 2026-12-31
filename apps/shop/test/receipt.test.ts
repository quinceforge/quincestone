import { describe, expect, it } from "vitest";
import { lifetime, receiptCookie, receiptToken, matchesReceipt, returnIdentity } from "../api/receipt";
import { canDeliver, type Listing } from "../api/cj-delivery";

describe("checkout receipt",()=>{
  const created="2026-01-01T00:00:00Z", now=Date.parse(created);
  const token=receiptToken("order","attempt","payment","session");
  it("binds each private identifier and expires on the server",()=>{
    expect(matchesReceipt(token,token,created,now)).toBe(true);
    for(let i=0;i<4;i++){
      const ids=["order","attempt","payment","session"] as [string,string,string,string];
      ids[i]="another";
      expect(matchesReceipt(token,receiptToken(...ids),created,now)).toBe(false);
    }
    for(const value of ["session","42","",token+"0"]) expect(matchesReceipt(value,token,created,now)).toBe(false);
    expect(matchesReceipt(token,token,created,now+lifetime*1000)).toBe(false);
    expect(matchesReceipt(token,token,"invalid",now)).toBe(false);
  });
  it("keeps access local to the shop and out of browser scripts",()=>{
    expect(receiptCookie(42,token)).toMatch(/^__Host-qs-order-42=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=/);
  });
  it("gives retries one return identity per order",()=>{
    expect(returnIdentity("order")).toBe(returnIdentity("order"));
    expect(returnIdentity("order")).not.toBe(returnIdentity("other"));
  });
});

it("blocks unreviewed, mismatched and ambiguous supplier listings",()=>{
  const item:Listing={pid:"test",variantId:"test",status:"approved",mediaRights:"approved",verifiedDestinations:["US"],usdCents:1500};
  expect(canDeliver("CJ-test",1500,"US",[item])).toBe(true);
  expect(canDeliver("CJ-test",1500,"US")).toBe(false);
  expect(canDeliver("CJ-test",1500,"CA",[item])).toBe(false);
  expect(canDeliver("CJ-test",1501,"US",[item])).toBe(false);
  for(const rows of [[item,item],[{...item,status:"private_review"}],[{...item,mediaRights:"unknown"}]]) {
    expect(canDeliver("CJ-test",1500,"US",rows)).toBe(false);
  }
});

it("keeps the archived six-lid offer blocked even with the exact ID and price",()=>{
  expect(canDeliver("CJ-1642738075476840448",1600,"US")).toBe(false);
  expect(canDeliver("CJ-1642738075476840449",1600,"US")).toBe(false);
});
