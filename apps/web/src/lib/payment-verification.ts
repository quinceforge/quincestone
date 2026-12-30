export type PaymentState =
  | { state: "paid"; paid: true }
  | { state: "processing" | "expired"; paid: false };

// Session status is intentionally not evidence of identity, engagement, or report ownership.
export function parsePaymentState(value: unknown): PaymentState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const {state, paid} = value as Record<string, unknown>;
  if (state === "paid" && paid === true) return {state, paid};
  if ((state === "processing" || state === "expired") && paid === false) return {state, paid};
  return null;
}
