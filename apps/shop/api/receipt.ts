import { createHash, timingSafeEqual } from "node:crypto";

export const lifetime = 60 * 60 * 24 * 60;

export function receiptName(number: number) {
  return "__Host-qs-order-" + number;
}

// Use all four random, server-bound identifiers. Neither a public order
// number nor a Stripe redirect/session alone is a receipt capability.
export function receiptToken(order: string, attempt: string, payment: string, session: string) {
  return createHash("sha256").update(JSON.stringify(["qs-receipt-v1", order, attempt, payment, session])).digest("hex");
}

export function matchesReceipt(value: string, expected: string, created: string, now = Date.now()) {
  const age = now - Date.parse(created);
  return age >= 0 && age < lifetime * 1000 && /^[a-f0-9]{64}$/.test(value) &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export function receiptCookie(number: number, token: string) {
  return receiptName(number)+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+lifetime;
}

export function returnIdentity(orderId: string) {
  const digest = createHash("sha256").update("qs-full-return-v1:"+orderId).digest("hex");
  return [digest.slice(0,8),digest.slice(8,12),"8"+digest.slice(13,16),"a"+digest.slice(17,20),digest.slice(20,32)].join("-");
}
