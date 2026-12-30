import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { getCurrentWorkspace } from "../../../../lib/workspace-context";
import { readWorkspaceIntake } from "../../../../lib/edge-workspace-runtime";

const DECISIONS = new Set(["approved", "rejected", "resolved"]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = await readWorkspaceIntake(request);
  if (!parsed.ok) return parsed.response;
  const { input, workspace } = parsed;
  const context = await getCurrentWorkspace(workspace);
  if (!context) return NextResponse.json({ error: { code: "unauthorized", message: "An authenticated workspace is required." } }, { status: 401 });
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json({ error: { code: "forbidden", message: "Only workspace owners and admins can make human-review decisions." } }, { status: 403 });
  }

  const { id: rawId } = await params;
  const id = rawId.toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: { code: "review_required", message: "A valid review id is required." } }, { status: 400 });
  }

  const decision = typeof input.decision === "string" ? input.decision : "";
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (!DECISIONS.has(decision)) return NextResponse.json({ error: { code: "invalid_decision", message: "Decision must be approved, rejected, or resolved." } }, { status: 400 });
  if (reason.length < 3 || reason.length > 2000) return NextResponse.json({ error: { code: "invalid_reason", message: "A decision reason between 3 and 2,000 characters is required." } }, { status: 400 });

  const supabase = await createClient();
  const review = await supabase.from("human_reviews").select("id").eq("workspace_id", context.workspace.id).eq("id", id).maybeSingle();
  if (review.error) return NextResponse.json({ error: { code: "review_lookup_failed", message: "The review could not be loaded." } }, { status: 500 });
  if (!review.data) return NextResponse.json({ error: { code: "review_not_found", message: "The review could not be found in this business." } }, { status: 404 });

  const { data, error } = await supabase.rpc("decide_human_review", {
    target_review: id,
    target_decision: decision,
    target_reason: reason,
  });

  if (error) {
    const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : error.code === "23514" ? 409 : error.code === "22023" ? 400 : 500;
    const message = status === 403 ? "You are not authorized to decide this review."
      : status === 404 ? "The review could not be found in this business."
      : status === 409 ? "This review cannot accept another decision. Refresh to see its current state."
      : status === 400 ? "The review decision is invalid."
      : "The review decision could not be recorded.";
    return NextResponse.json({ error: { code: "review_decision_failed", message } }, { status });
  }

  // A successful transport is not proof of a persisted human decision.
  // Reject incomplete or mismatched receipts, including an older runtime response.
  if (!data || typeof data !== "object" || Array.isArray(data)
    || data.ok !== true || data.review_id !== id || data.decision !== decision) {
    return NextResponse.json({ error: { code: "review_decision_unconfirmed", message: "The decision could not be confirmed. Refresh the review before attempting another decision." } }, { status: 502 });
  }

  return NextResponse.json(data);
}
