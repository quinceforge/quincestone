/**
 * Catalogue taxonomy: the single definition of customer departments, aisles,
 * storage collection keys and legacy key mapping for Shop and Admin.
 *
 * Pure data and functions only: no I/O, no framework, no environment access, so
 * it is safe on both server and client entry points.
 *
 * Three levels:
 *   department  customer navigation (drive, living, travel, work, tech). Never stored.
 *   aisle       optional sub-navigation inside a department. Living aisles map 1:1
 *               to a storage collection key.
 *   collection  the value stored in public.commerce_products.collection.
 *
 * The database stays authoritative for which collection keys it accepts. On main
 * today it accepts only the legacy set (travel, drive, companion, home-outdoor).
 * The additive migrations that widen and later narrow it live in
 * supabase/migrations_pending/taxonomy and are BLOCKED until owner approval.
 * The contract test in catalogue-taxonomy.test.ts keeps both lists in sync.
 */

/** Canonical storage keys accepted once taxonomy phase 1 is applied. */
export const collectionKeys = ["drive", "home", "pet", "personal_care", "travel", "work", "tech"] as const;
export type CollectionKey = (typeof collectionKeys)[number];

/** Legacy storage keys still present on main, and the canonical key each one means. */
export const legacyCollectionAliases = {
  companion: "pet",
  "home-outdoor": "home",
} as const satisfies Readonly<Record<string, CollectionKey>>;
export type LegacyCollectionKey = keyof typeof legacyCollectionAliases;

/** Every storage key the database accepts on main today (constraint in 20260907205712). */
export const mainCollectionKeys = ["travel", "drive", "companion", "home-outdoor"] as const;

export const departmentKeys = ["drive", "living", "travel", "work", "tech"] as const;
export type DepartmentKey = (typeof departmentKeys)[number];

export type Aisle = {
  readonly key: CollectionKey;
  readonly label: string;
  readonly path: string;
};

export type Department = {
  readonly key: DepartmentKey;
  readonly label: string;
  readonly path: string;
  /** Storage keys whose products belong to this department. */
  readonly collections: readonly CollectionKey[];
  /** Customer-facing aisles. Only aisles with their own storage key are listed. */
  readonly aisles: readonly Aisle[];
  /** What the department covers, for copy and classification review. Not stored. */
  readonly scope: readonly string[];
};

export const departments: readonly Department[] = [
  { key: "drive", label: "Drive", path: "/drive", collections: ["drive"], aisles: [], scope: [] },
  {
    key: "living",
    label: "Living",
    path: "/living",
    collections: ["home", "pet", "personal_care"],
    aisles: [
      { key: "home", label: "Home", path: "/living/home" },
      { key: "pet", label: "Pet", path: "/living/pet" },
      { key: "personal_care", label: "Personal Care", path: "/living/personal-care" },
    ],
    scope: ["Home", "Pet", "Personal Care"],
  },
  { key: "travel", label: "Travel", path: "/travel", collections: ["travel"], aisles: [], scope: [] },
  { key: "work", label: "Work", path: "/work", collections: ["work"], aisles: [], scope: [] },
  {
    key: "tech",
    label: "Tech",
    path: "/tech",
    collections: ["tech"],
    aisles: [],
    scope: ["Digital gadgets", "Electronics", "Audio", "Charging", "Connectivity"],
  },
];

/**
 * Old public URLs and the single-hop destination each one now has. Includes the
 * legacy collection routes on main and the department routes proposed in #166.
 */
export const legacyPathRedirects: Readonly<Record<string, string>> = {
  companion: "/living/pet",
  "home-outdoor": "/living/home",
  home: "/living/home",
  pet: "/living/pet",
};

const collectionToDepartment = new Map<CollectionKey, Department>(
  departments.flatMap((department) => department.collections.map((key) => [key, department] as const)),
);
const collectionToAisle = new Map<CollectionKey, Aisle>(
  departments.flatMap((department) => department.aisles.map((aisle) => [aisle.key, aisle] as const)),
);

function isCollectionKey(value: string): value is CollectionKey {
  return (collectionKeys as readonly string[]).includes(value);
}

/** Canonical storage key for a stored or submitted value, or undefined when unknown. */
export function canonicalCollection(value: string | null | undefined): CollectionKey | undefined {
  if (typeof value !== "string") return undefined;
  const key = Object.hasOwn(legacyCollectionAliases, value) ? legacyCollectionAliases[value as LegacyCollectionKey] : value;
  return isCollectionKey(key) ? key : undefined;
}

export function departmentByKey(key: string): Department | undefined {
  return departments.find((department) => department.key === key);
}

export function departmentForCollection(value: string | null | undefined): Department | undefined {
  const key = canonicalCollection(value);
  return key ? collectionToDepartment.get(key) : undefined;
}

export function aisleForCollection(value: string | null | undefined): Aisle | undefined {
  const key = canonicalCollection(value);
  return key ? collectionToAisle.get(key) : undefined;
}

/** "Living / Pet", "Drive", or "Unclassified" for a key no department claims. */
export function collectionLabel(value: string | null | undefined): string {
  const department = departmentForCollection(value);
  if (!department) return "Unclassified";
  const aisle = aisleForCollection(value);
  return aisle ? `${department.label} / ${aisle.label}` : department.label;
}

export type CatalogueScope =
  | { readonly kind: "all" }
  | { readonly kind: "department"; readonly department: Department }
  | { readonly kind: "aisle"; readonly department: Department; readonly aisle: Aisle };

/** True when a stored value (legacy or canonical) belongs to the scope. */
export function collectionInScope(value: string | null | undefined, scope: CatalogueScope): boolean {
  if (scope.kind === "all") return true;
  const key = canonicalCollection(value);
  if (!key) return false;
  return scope.kind === "aisle" ? key === scope.aisle.key : scope.department.collections.includes(key);
}

export type CatalogueRoute =
  | { readonly kind: "scope"; readonly scope: CatalogueScope }
  | { readonly kind: "redirect"; readonly to: string };

/** Resolve a Shop path (without leading slash, split on "/") to a catalogue scope or a redirect. */
export function resolveCatalogueRoute(path: readonly string[]): CatalogueRoute | undefined {
  const [first, second, ...rest] = path;
  if (!first || rest.length) return undefined;
  if (!second && Object.hasOwn(legacyPathRedirects, first)) return { kind: "redirect", to: legacyPathRedirects[first] };
  const department = departments.find((item) => item.path === `/${first}`);
  if (!department) return undefined;
  if (!second) return { kind: "scope", scope: { kind: "department", department } };
  const aisle = department.aisles.find((item) => item.path === `/${first}/${second}`);
  return aisle ? { kind: "scope", scope: { kind: "aisle", department, aisle } } : undefined;
}

export type AisleAvailability = { readonly aisle: Aisle; readonly available: boolean };
export type DepartmentAvailability = {
  readonly department: Department;
  readonly available: boolean;
  readonly aisles: readonly AisleAvailability[];
};

/**
 * Which departments and aisles have at least one published product. Pass the
 * collection values of rows read from the public catalogue (published products
 * only). Anything not proven published is unavailable, so callers render it as
 * "Soon" and unlinked.
 */
export function departmentAvailability(publishedCollections: Iterable<string | null | undefined>): DepartmentAvailability[] {
  const published = new Set<CollectionKey>();
  for (const value of publishedCollections) {
    const key = canonicalCollection(value);
    if (key) published.add(key);
  }
  return departments.map((department) => ({
    department,
    available: department.collections.some((key) => published.has(key)),
    aisles: department.aisles.map((aisle) => ({ aisle, available: published.has(aisle.key) })),
  }));
}
