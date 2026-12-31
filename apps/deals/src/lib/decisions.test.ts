import { expect, it } from "vitest";
import { groupDecisions } from "./decisions";
import { minorUnits } from "./amount";

const actor="aaaaaaaa-1111-4111-8111-111111111111";
const other="bbbbbbbb-1111-4111-8111-111111111111";
const row={id:actor,deal_id:other,title:"Terms",decision_maker:actor,requested_by:other,status:"requested"};
it("groups only the current user's open decisions",()=>{
  expect(groupDecisions([row,{...row,decision_maker:other}],actor)).toEqual({assigned:[row],requested:[]});
  expect(groupDecisions([row],other).requested).toEqual([row]);
  expect(()=>groupDecisions(null,actor)).toThrow();
  expect(()=>groupDecisions([{...row,status:"approved"}],actor)).toThrow();
});
it("distinguishes an open price from exact cents and malformed amounts",()=>{
  expect(minorUnits("")).toBeNull();
  expect(minorUnits("0")).toBe(0);
  expect(minorUnits("100,000.09")).toBe(10000009);
  for (const value of ["1.005","1e4","1,20","-1","0x10"]) expect(minorUnits(value)).toBeUndefined();
});
