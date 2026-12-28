import {describe,it,expect} from "vitest";
import {departments,normalizeDepartment,matchesDepartment,departmentLabel} from "./departments";
describe("canonical departments",()=>{
  it("contains exactly the five approved departments",()=>expect(departments.map(d=>d.id)).toEqual(["drive","home","pet","travel","work"]));
  it.each([["companion","pet"],["home-outdoor","home"],["work","work"]])("normalizes %s", (legacy,canonical)=>expect(normalizeDepartment(legacy)).toBe(canonical));
  it("filters old and new catalogue data together",()=>{expect(matchesDepartment("companion","pet")).toBe(true);expect(matchesDepartment("pet","companion")).toBe(true);expect(matchesDepartment("home-outdoor","home")).toBe(true);expect(matchesDepartment("home","pet")).toBe(false);});
  it("never treats unknown departments as equal",()=>{expect(matchesDepartment("fake","fake")).toBe(false);expect(normalizeDepartment("constructor")).toBeUndefined();});
  it("labels legacy records canonically",()=>{expect(departmentLabel("companion")).toBe("Pet");expect(departmentLabel("home-outdoor")).toBe("Home");});
});
