// Browser-only bag state. Prices and availability remain server-authoritative.
export type CartItem = { variantId: string; quantity: number };
export const MAX_CART_QUANTITY = 20;
export const MAX_CART_LINES = 50;

export function readCart(): CartItem[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("qs-commerce-cart") || "[]");
    if (!Array.isArray(raw)) return [];
    const quantities = new Map<string, number>();
    for (const item of raw) {
      if (!item || typeof item.variantId !== "string" || !item.variantId || !Number.isSafeInteger(item.quantity) || item.quantity < 1) continue;
      if (!quantities.has(item.variantId) && quantities.size >= MAX_CART_LINES) continue;
      quantities.set(item.variantId, Math.min(MAX_CART_QUANTITY, (quantities.get(item.variantId) || 0) + item.quantity));
    }
    return Array.from(quantities, ([variantId, quantity]) => ({variantId, quantity}));
  } catch { return []; }
}
export function writeCart(items: CartItem[]) {
  localStorage.setItem("qs-commerce-cart", JSON.stringify(items));
  window.dispatchEvent(new Event("qs-cart-change"));
}
export function addToCart(variantId: string, quantity = 1) {
  if (!variantId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) return "Choose a valid quantity.";
  const items = readCart();
  const line = items.find(item => item.variantId === variantId);
  if (line && line.quantity + quantity > MAX_CART_QUANTITY) return "The maximum quantity for this product is in your bag.";
  if (!line && items.length >= MAX_CART_LINES) return "Your bag has reached its item limit.";
  try {
    writeCart(line ? items.map(item => item.variantId === variantId ? {...item, quantity: item.quantity + quantity} : item) : [...items, {variantId, quantity}]);
    return "Added to your bag.";
  } catch { return "Your bag could not be updated. Please check your browser storage."; }
}
