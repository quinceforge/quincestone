import { describe, expect, it } from "vitest";
import { commandErrorMessage, DealCommandError, parseCommandError } from "./command-error";

const privateBody = JSON.stringify({
  code: "40001", message: "internal-table-name", details: "private-data", hint: "secret-token",
});

describe("Deals safe command error boundary", () => {
  it("preserves a known SQLSTATE but neither the provider body nor its message", () => {
    const error = parseCommandError(400, privateBody);
    expect(error.code).toBe("40001");
    expect(error.message).toMatch(/changed since you opened/);
    expect(JSON.stringify(error)).not.toMatch(/internal-table-name|private-data|secret-token/);
    expect(error.message).not.toMatch(/internal-table-name|private-data|secret-token/);
  });
  it("maps authority refusal without showing the database message", () => {
    expect(parseCommandError(403, '{"code":"42501","message":"private"}').message)
      .toBe("You are not authorized to take this action on this deal.");
  });
  it("never returns unknown upstream strings or unknown codes", () => {
    for (const body of ["secret-token", "{", "null", "[]", '{"code":"SECRET","message":"private"}', "x".repeat(9000)]) {
      const error = parseCommandError(502, body);
      expect(error.code).toBeNull();
      expect(error.message).toMatch(/could not be confirmed/);
      expect(error.message).not.toMatch(/secret-token|SECRET|private/);
    }
  });
  it("does not echo unknown exceptions, even if an error message was overwritten", () => {
    expect(commandErrorMessage(new Error("private upstream detail"), "Safe fallback")).toBe("Safe fallback");
    const typed = new DealCommandError(403);
    typed.message = "private detail";
    expect(commandErrorMessage(typed, "Safe fallback")).toBe("You are not authorized to take this action on this deal.");
  });
  it("shows only known messages for missing commands and invalid values", () => {
    expect(parseCommandError(404, '{"code":"PGRST202","message":"private"}').message).toBe("This Deals command is not available.");
    expect(parseCommandError(400, '{"code":"22023","message":"private"}').message).toMatch(/invalid values/);
  });
});
