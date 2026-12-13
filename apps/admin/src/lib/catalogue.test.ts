import { describe, expect, it } from "vitest";
import { adminCollectionLabel } from "./catalogue";

describe("adminCollectionLabel", () => {
  it("labels main's legacy keys with their department and aisle", () => {
    expect(adminCollectionLabel("companion")).toBe("LIVING / PET");
    expect(adminCollectionLabel("home-outdoor")).toBe("LIVING / HOME");
    expect(adminCollectionLabel("drive")).toBe("DRIVE");
    expect(adminCollectionLabel("travel")).toBe("TRAVEL");
  });

  it("labels canonical keys identically to their legacy aliases", () => {
    expect(adminCollectionLabel("pet")).toBe(adminCollectionLabel("companion"));
    expect(adminCollectionLabel("home")).toBe(adminCollectionLabel("home-outdoor"));
    expect(adminCollectionLabel("personal_care")).toBe("LIVING / PERSONAL CARE");
    expect(adminCollectionLabel("work")).toBe("WORK");
    expect(adminCollectionLabel("tech")).toBe("TECH");
  });

  it("never invents a department for an unknown or department key", () => {
    for (const value of ["living", "unknown", "constructor", "", null, undefined]) {
      expect(adminCollectionLabel(value)).toBe("UNCLASSIFIED");
    }
  });
});
