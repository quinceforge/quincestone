"use server";
import { revalidatePath } from "next/cache";
import { rpc } from "@/lib/supabase/http";
import { commandErrorMessage } from "@/lib/supabase/command-error";

export async function decide(id: string, _previous: string, form: FormData) {
  const outcome = form.get("outcome");
  const reason = String(form.get("reason") ?? "").trim();
  if ((outcome !== "approved" && outcome !== "declined") || !reason || reason.length > 1000)
    return "Choose a decision and enter a reason of up to 1,000 characters.";
  try {
    const receipt = await rpc<string>("decide_deal_decision", {
      p_decision_id:id, p_outcome:outcome, p_reason:reason,
    });
    if (receipt !== id) return "Decision unconfirmed. Refresh before retrying.";
  } catch (error) {
    return commandErrorMessage(error,"Decision unconfirmed. Refresh before retrying.");
  }
  revalidatePath("/inbox");
  revalidatePath("/deals","layout");
  return "Decision recorded.";
}
