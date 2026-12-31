export function parseDealAmount(input: string): number | null {
  const value=input.trim();
  if (!value) return null;
  if (!/^(?:\d{1,13})(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter a nonnegative amount with up to two decimal places.");
  const [whole,fraction=""]=value.split(".");
  const amount=Number(whole+fraction.padEnd(2,"0"));
  if (!Number.isSafeInteger(amount)||amount>999_999_999_999_999) throw new Error("Amount exceeds the supported limit.");
  return amount;
}
export const QDE_OPEN_OFFER_STATUSES = ["draft","proposed","counteroffer","acceptable_pending_approval"];
export const QDE_NEGOTIATION_STATUSES = ["proposed","negotiating","awaiting_approval"];
export function qdeAppCommandsEnabled(){return process.env.QUINCESTONE_QDE_APP_COMMANDS_ENABLED==="true";}
