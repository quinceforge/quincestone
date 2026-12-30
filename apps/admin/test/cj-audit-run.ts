import alternatives from "../src/lib/cj-alternatives.json";
import { it, expect } from "vitest";
import selection from "@quincestone/config/cj-selection.json";
import { CJClient } from "../src/lib/cj-commerce";
import { inspectListing } from "./cj-audit";

it("checks the private CJ selection without placing orders",async()=>{
  const {QS_TEST_CJ_KEY:key,QS_TEST_COUNTRY:country,QS_TEST_ZIP:zip}=process.env;
  if (process.env.NODE_ENV!=="test" || process.env.CI || process.env.VERCEL || process.env.VERCEL_ENV ||
      process.env.QS_TEST_MODE!=="synthetic-only" || !key || !country || !/^[A-Z]{2}$/.test(country))
    throw Error("Local CJ test access and destination required");
  if (country==="US" ? !zip || !/^[0-9]{5}(-[0-9]{4})?$/.test(zip) : zip!==undefined) throw Error("Supply QS_TEST_ZIP for US only");
  expect(selection).toHaveLength(15);
  expect(new Set(selection.map(row=>row.pid)).size).toBe(15);
  const client=new CJClient(key);
  const blocked:string[]=[];
  const rows = [...selection,...alternatives];
  expect(new Set(rows.map(row=>row.pid)).size).toBe(rows.length);
  for (const item of rows) {
    const result=await inspectListing(client,item,country,zip).catch(()=>({status:"BLOCKED",reason:"Provider evidence unavailable"}));
    console.info(JSON.stringify({alternativeTo:"alternativeTo" in item ? item.alternativeTo : null,pid:item.pid,country,zip,usdCents:item.usdCents,mediaRights:item.mediaRights,
      checkedAt:new Date().toISOString(),result}));
    if (!("alternativeTo" in item) && result.status!=="QUOTED") blocked.push(item.pid);
  }
  expect(blocked).toEqual([]);
}, 900000);
