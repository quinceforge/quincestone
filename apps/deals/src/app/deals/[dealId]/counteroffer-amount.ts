// Preserve the existing two-decimal Deals form contract; reject ambiguous numbers
// and never round a value silently or convert money through binary floating point.
const MAX_MINOR = 999_999_999_999_999n;

export function parseCounterofferMinor(input: string): number | null {
  const text = input.trim();
  if (!text) return null;
  if (text.length > 64 || !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) {
    throw new Error("Enter a valid non-negative value with at most two decimal places.");
  }
  const [whole, fraction = ""] = text.replace(/,/g, "").split(".");
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (minor > MAX_MINOR) throw new Error("Enter a value within the supported amount range.");
  return Number(minor);
}
