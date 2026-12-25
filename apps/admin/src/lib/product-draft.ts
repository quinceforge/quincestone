export const draftDepartments = [
  { value: "drive", label: "Drive" },
  { value: "home", label: "Home" },
  { value: "pet", label: "Pet" },
  { value: "travel", label: "Travel" },
  { value: "work", label: "Work" },
] as const;
export const draftCurrencies = ["NGN", "USD", "GBP", "AED"] as const;

export function normalizeDraftDepartment(value: string) {
  const key = value === "companion" ? "pet" : value === "home-outdoor" ? "home" : value;
  return draftDepartments.find(department => department.value === key);
}

export function parseProductDraft(form: FormData) {
  const field = (key: string) => {
    const value = form.get(key);
    if (typeof value !== "string") throw new Error("Invalid form field.");
    return value.trim();
  };
  const slug = field("slug"), name = field("name"), requestedCollection = field("collection");
  const department = normalizeDraftDepartment(requestedCollection);
  const description = field("description"), headline = field("headline");
  const sku = field("sku"), currency = field("currency"), price = field("price");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 100)
    throw new Error("Use a lowercase slug with letters, numbers and single hyphens.");
  if (!name || name.length > 160 || !headline || headline.length > 160 || !description || description.length > 2000)
    throw new Error("Enter a name, headline and description within their length limits.");
  if (!department) throw new Error("Select a supported department.");
  if (department.value === "work") throw new Error("Work department is pending canonical database migration; draft creation is unavailable.");
  if (!sku && (currency || price)) throw new Error("Enter an SKU before adding currency or price.");
  if (sku && (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(sku) || !draftCurrencies.some(c => c === currency)))
    throw new Error("Enter a valid SKU and currency for the draft variant.");
  // Prices are supplied as integer minor units without floating-point conversion.
  if (price && (!/^\d+$/.test(price) || !Number.isSafeInteger(Number(price)) || Number(price) < 1 || Number(price) > 2147483647))
    throw new Error("Enter a positive integer minor-unit price, or leave it blank.");
  return {
    target_slug: slug, target_name: name, target_collection: ({ drive: "drive", home: "home-outdoor", pet: "companion", travel: "travel" } as Record<string, string>)[department.value] ?? department.value,
    target_description: description, target_headline: headline,
    target_sku: sku || null, target_currency: currency || null,
    target_price_amount: price ? Number(price) : null,
  };
}
