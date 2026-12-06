import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  aisleForCollection,
  canonicalCollection,
  collectionInScope,
  collectionKeys,
  collectionLabel,
  departmentAvailability,
  departmentByKey,
  departmentForCollection,
  departmentKeys,
  departments,
  legacyCollectionAliases,
  mainCollectionKeys,
  resolveCatalogueRoute,
} from "./catalogue-taxonomy";

const repoRoot = resolve(process.cwd(), "../..");
const readRepo = (path: string) => readFileSync(resolve(repoRoot, path), "utf8");

function constraintKeys(sql: string, pattern: RegExp): string[] {
  const match = sql.match(pattern);
  if (!match) throw new Error(`constraint not found for ${pattern}`);
  return [...match[1].matchAll(/'([^']+)'/g)].map((item) => item[1]).sort();
}

describe("catalogue taxonomy", () => {
  it("defines exactly five departments in customer order", () => {
    expect(departments.map((item) => item.key)).toEqual(["drive", "living", "travel", "work", "tech"]);
    expect(departments.map((item) => item.label)).toEqual(["Drive", "Living", "Travel", "Work", "Tech"]);
    expect(departmentKeys).toEqual(departments.map((item) => item.key));
  });

  it("puts Home, Pet and Personal Care in Living and the agreed scope in Tech", () => {
    const living = departmentByKey("living");
    expect(living?.aisles.map((aisle) => [aisle.key, aisle.label, aisle.path])).toEqual([
      ["home", "Home", "/living/home"],
      ["pet", "Pet", "/living/pet"],
      ["personal_care", "Personal Care", "/living/personal-care"],
    ]);
    expect(departmentByKey("tech")?.scope).toEqual(["Digital gadgets", "Electronics", "Audio", "Charging", "Connectivity"]);
  });

  it("assigns every storage key to exactly one department and never stores a department key", () => {
    const assigned = departments.flatMap((item) => item.collections);
    expect([...assigned].sort()).toEqual([...collectionKeys].sort());
    expect(new Set(assigned).size).toBe(assigned.length);
    expect(canonicalCollection("living")).toBeUndefined();
  });

  it("maps every legacy and canonical key, and nothing else", () => {
    expect(canonicalCollection("companion")).toBe("pet");
    expect(canonicalCollection("home-outdoor")).toBe("home");
    for (const key of collectionKeys) expect(canonicalCollection(key)).toBe(key);
    for (const key of mainCollectionKeys) expect(canonicalCollection(key)).toBeDefined();
    for (const value of ["", "unknown", "constructor", "toString", "__proto__", "Pet", "personal-care", null, undefined]) {
      expect(canonicalCollection(value)).toBeUndefined();
    }
  });

  it("labels legacy and canonical rows identically", () => {
    expect(collectionLabel("companion")).toBe("Living / Pet");
    expect(collectionLabel("pet")).toBe("Living / Pet");
    expect(collectionLabel("home-outdoor")).toBe("Living / Home");
    expect(collectionLabel("personal_care")).toBe("Living / Personal Care");
    expect(collectionLabel("drive")).toBe("Drive");
    expect(collectionLabel("tech")).toBe("Tech");
    expect(collectionLabel("unknown")).toBe("Unclassified");
    expect(departmentForCollection("companion")?.key).toBe("living");
    expect(aisleForCollection("travel")).toBeUndefined();
  });

  it("filters legacy and canonical rows into the same department and aisle", () => {
    const living = departmentByKey("living")!;
    const pet = living.aisles.find((aisle) => aisle.key === "pet")!;
    expect(collectionInScope("companion", { kind: "department", department: living })).toBe(true);
    expect(collectionInScope("home", { kind: "department", department: living })).toBe(true);
    expect(collectionInScope("drive", { kind: "department", department: living })).toBe(false);
    expect(collectionInScope("companion", { kind: "aisle", department: living, aisle: pet })).toBe(true);
    expect(collectionInScope("home-outdoor", { kind: "aisle", department: living, aisle: pet })).toBe(false);
    expect(collectionInScope("unknown", { kind: "all" })).toBe(true);
    expect(collectionInScope("unknown", { kind: "department", department: living })).toBe(false);
  });

  it("resolves department and aisle routes and redirects legacy paths in one hop", () => {
    expect(resolveCatalogueRoute(["tech"])).toMatchObject({ kind: "scope", scope: { kind: "department", department: { key: "tech" } } });
    expect(resolveCatalogueRoute(["living", "personal-care"])).toMatchObject({ kind: "scope", scope: { kind: "aisle", aisle: { key: "personal_care" } } });
    expect(resolveCatalogueRoute(["companion"])).toEqual({ kind: "redirect", to: "/living/pet" });
    expect(resolveCatalogueRoute(["home-outdoor"])).toEqual({ kind: "redirect", to: "/living/home" });
    expect(resolveCatalogueRoute(["home"])).toEqual({ kind: "redirect", to: "/living/home" });
    expect(resolveCatalogueRoute(["pet"])).toEqual({ kind: "redirect", to: "/living/pet" });
    for (const path of [[], ["living", "drive"], ["drive", "home"], ["living", "pet", "x"], ["constructor"], ["personal_care"]]) {
      expect(resolveCatalogueRoute(path)).toBeUndefined();
    }
    for (const department of departments) {
      for (const aisle of department.aisles) expect(aisle.path.startsWith(`${department.path}/`)).toBe(true);
    }
  });

  it("marks departments and aisles available only when a published product proves it", () => {
    expect(departmentAvailability([]).every((item) => !item.available && item.aisles.every((aisle) => !aisle.available))).toBe(true);
    const availability = departmentAvailability(["companion", "unknown", null]);
    const living = availability.find((item) => item.department.key === "living")!;
    expect(living.available).toBe(true);
    expect(living.aisles.map((item) => [item.aisle.key, item.available])).toEqual([["home", false], ["pet", true], ["personal_care", false]]);
    expect(availability.filter((item) => item.available).map((item) => item.department.key)).toEqual(["living"]);
  });

  it("matches main's legacy constraint and the pending phase 1 and phase 3 constraints", () => {
    const main = readRepo("supabase/migrations/20260907205712_commerce_platform_godmode.sql");
    expect(constraintKeys(main, /collection text not null check \(collection in \(([^)]*)\)\)/)).toEqual([...mainCollectionKeys].sort());

    const phase1 = readRepo("supabase/migrations_pending/taxonomy/20261207060000_catalogue_taxonomy_phase1_additive.sql");
    const phase1Keys = constraintKeys(phase1, /add constraint commerce_products_collection_check\s+check \(collection in \(([^)]*)\)\)/);
    expect(phase1Keys).toEqual([...collectionKeys, ...Object.keys(legacyCollectionAliases)].sort());

    const phase3 = readRepo("supabase/migrations_pending/taxonomy/20261207062000_catalogue_taxonomy_phase3_narrow_constraint.sql");
    expect(constraintKeys(phase3, /add constraint commerce_products_collection_check\s+check \(collection in \(([^)]*)\)\)/)).toEqual([...collectionKeys].sort());

    for (const [legacy, canonical] of Object.entries(legacyCollectionAliases)) {
      expect(phase1).toContain(`when '${legacy}' then '${canonical}'`);
    }
  });
});
