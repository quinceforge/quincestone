"use server";

import { revalidatePath } from "next/cache";
import { requireAssessmentAuthority } from "@/lib/assessment";

export async function decideAssessment(formData: FormData) {
  const { supabase } = await requireAssessmentAuthority("admin");
  const id = String(formData.get("assessment_id") || "");
  const decision = String(formData.get("decision") || "");
  const notes = String(formData.get("notes") || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || notes.length > 4000 || !["approved", "changes_requested", "rejected"].includes(decision)) throw new Error("Invalid assessment decision.");

  const { error } = await supabase.rpc("decide_assessment_review", {
    target_assessment: id,
    target_decision: decision,
    target_notes: notes || null,
    target_report: null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/assessments");
}
