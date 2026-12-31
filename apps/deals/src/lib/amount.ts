// The supported deal currencies all use two decimal places.
export function minorUnits(input: string): number | null | undefined {
  if (!input) return null;
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(input)) return undefined;
  const [whole, fraction = ""] = input.replaceAll(",", "").split(".");
  const value = Number(whole + fraction.padEnd(2, "0"));
  return Number.isSafeInteger(value) && value <= 999_999_999_999_999 ? value : undefined;
}
