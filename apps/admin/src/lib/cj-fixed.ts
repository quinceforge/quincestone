import selection from "@quincestone/config/cj-selection.json";
import { quoteAtPrice, type priceRecommendation } from "./cj-pricing";

export function quoteRetail(pid: string, costs: Parameters<typeof priceRecommendation>[0]) {
  return quoteAtPrice(selection.find(row => row.pid === pid)?.usdCents, costs);
}
