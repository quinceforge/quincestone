"use server";
import { revalidatePath } from "next/cache";
import { rpc } from "@/lib/supabase/http";
import { commandErrorMessage } from "@/lib/supabase/command-error";
import { parseCounterofferMinor } from "./counteroffer-amount";

export type DealActionState = { error?: string; success?: string };
const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
};
const confirmedId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
const unconfirmed = "The change could not be confirmed. Refresh and inspect the deal before retrying.";

export async function createCounteroffer(dealId: string, _: DealActionState, form: FormData): Promise<DealActionState> {
  let amount: number | null;
  try {
    amount = parseCounterofferMinor(text(form, "value"));
  } catch {
    return { error: "Enter a valid non-negative value with at most two decimal places within the supported range." };
  }
  try {
    const result = await rpc<unknown>("create_deal_counteroffer", {
      p_deal_id: dealId, p_value_minor: amount, p_currency: text(form, "currency") || null,
      p_summary: text(form, "summary") || null, p_expires_at: null,
    });
    if (!confirmedId(result)) return { error: unconfirmed };
    revalidatePath(`/deals/${dealId}`);
    return { success: "Counteroffer recorded. Review its recorded version." };
  } catch (error) {
    return { error: commandErrorMessage(error, unconfirmed) };
  }
}

export async function requestDecision(dealId: string, _: DealActionState, form: FormData): Promise<DealActionState> {
  try {
    const result = await rpc<unknown>("request_deal_decision", {
      p_deal_id: dealId, p_title: text(form, "title"), p_offer_id: null, p_term_id: null,
      p_decision_maker: text(form, "decisionMaker") || null, p_reason: text(form, "reason") || null,
    });
    if (!confirmedId(result)) return { error: unconfirmed };
    revalidatePath(`/deals/${dealId}`);
    return { success: "Authority request recorded. No approval has been inferred." };
  } catch (error) {
    return { error: commandErrorMessage(error, unconfirmed) };
  }
}
