import alternatives from "./cj-alternatives.json";
import selection from "@quincestone/config/cj-selection.json";
import { quoteAtPrice, type priceRecommendation } from "./cj-pricing";

export function fixedPriceFor(pid: string) {
  return [...selection,...alternatives].find(row => row.pid === pid)?.usdCents;
}

export function quoteRetail(pid: string, costs: Parameters<typeof priceRecommendation>[0]) {
  return quoteAtPrice(fixedPriceFor(pid), costs);
}
