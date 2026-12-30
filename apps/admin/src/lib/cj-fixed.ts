import selection from "@quincestone/config/cj-selection.json";
import { priceRecommendation } from "./cj-pricing";

export function quoteRetail(pid: string, costs: Parameters<typeof priceRecommendation>[0]) {
  const minimum = priceRecommendation(costs);
  const item = selection.find(row => row.pid === pid);
  if (!item) return minimum;
  const retailMinor = item.usdCents;
  if (retailMinor < minimum.retailMinor) throw new Error("Fixed price below required margin.");
  const variableFeeMinor = Math.ceil(retailMinor * costs.variableFeeBps / 10000);
  const contributionMinor = retailMinor - costs.productMinor - costs.shippingMinor - costs.fixedExpenseMinor - variableFeeMinor;
  return { retailMinor, variableFeeMinor, contributionMinor, marginBps: Math.floor(contributionMinor * 10000 / retailMinor) };
}
