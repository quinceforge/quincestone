import { describe, expect, it } from "vitest";
import { validateCustomerInput } from "./customer-contract";
describe("business customer contract", () => {
  it("normalizes names and email", () => {
    expect(validateCustomerInput({name:"  Acme   Ltd ",email:"  SALES@EXAMPLE.COM ",phone:null,notes:"  First contact  "}))
      .toEqual({name:"Acme Ltd",email:"sales@example.com",phone:null,notes:"First contact"});
  });
  it("supports phone-only contacts", () => {
    expect(validateCustomerInput({name:"Jane",email:null,phone:"+234 800 123 4567",notes:null}).phone).toBe("+234 800 123 4567");
  });
  it.each([
    {name:"",email:"a@b.com",phone:null,notes:null},
    {name:"Customer",email:null,phone:null,notes:null},
    {name:"Customer",email:"invalid",phone:null,notes:null},
    {name:"Customer",email:null,phone:"abc",notes:null},
    {name:"Customer",email:"a@b.com",phone:null,notes:"x".repeat(2001)}
  ])("rejects invalid customer record %#", input => {
    expect(() => validateCustomerInput(input)).toThrow();
  });
});
