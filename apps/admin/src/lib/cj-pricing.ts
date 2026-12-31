const MAX_MINOR = 10_000_000;
function integer(n: number, max: number, min = 0) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error("Invalid pricing input.");
  return n;
}
export function priceRecommendation(input: {
  productMinor: number; shippingMinor: number; fixedExpenseMinor: number;
  variableFeeBps: number; targetMarginBps: number;
}) {
  const cost = integer(input.productMinor, MAX_MINOR, 1) + integer(input.shippingMinor, MAX_MINOR) + integer(input.fixedExpenseMinor, MAX_MINOR);
  const fee = integer(input.variableFeeBps, 5000);
  const margin = integer(input.targetMarginBps, 8000, 1);
  if (fee + margin >= 9000) throw new Error("Fee and margin assumptions are not viable.");
  // Round the percentage fee upward, never overstate estimated contribution.
  // Integer arithmetic stays below MAX_SAFE_INTEGER under these limits.
  const retailMinor = Math.ceil((cost + 1) * 10000 / (10000 - fee - margin));
  integer(retailMinor, MAX_MINOR, 1);
  const variableFeeMinor = Math.ceil(retailMinor * fee / 10000);
  const contributionMinor = retailMinor - cost - variableFeeMinor;
  if (contributionMinor * 10000 < retailMinor * margin) throw new Error("Margin floor not met.");
  return { retailMinor, variableFeeMinor, contributionMinor, marginBps: Math.floor(contributionMinor * 10000 / retailMinor) };
}

export function quoteAtPrice(retailMinor: number | undefined, costs: Parameters<typeof priceRecommendation>[0]) {
  const minimum = priceRecommendation(costs);
  if (retailMinor === undefined) return minimum;
  integer(retailMinor, MAX_MINOR, 1);
  if (retailMinor < minimum.retailMinor) throw new Error("Fixed price below required margin.");
  const variableFeeMinor = Math.ceil(retailMinor * costs.variableFeeBps / 10000);
  const contributionMinor = retailMinor - costs.productMinor - costs.shippingMinor - costs.fixedExpenseMinor - variableFeeMinor;
  return { retailMinor, variableFeeMinor, contributionMinor, marginBps: Math.floor(contributionMinor * 10000 / retailMinor) };
}
