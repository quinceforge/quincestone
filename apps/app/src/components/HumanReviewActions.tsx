"use client";

import { workspaceApiPath } from "@/lib/business-navigation";
import { useState } from "react";

export function HumanReviewActions({ reviewId, workspace }: { reviewId: string; workspace?: string }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsRefresh, setNeedsRefresh] = useState(false);

  async function decide(decision: "approved" | "rejected" | "resolved") {
    if (busy || needsRefresh) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(workspaceApiPath(`/api/human-reviews/${reviewId}`, workspace), {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, reason }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409 || response.status >= 500) setNeedsRefresh(true);
        setError(payload?.error?.message ?? "The decision could not be recorded. Refresh the review to confirm its current state.");
        setBusy(false);
        return;
      }
      if (payload?.ok !== true || payload.review_id !== reviewId || payload.decision !== decision) {
        throw new Error("The decision could not be confirmed. Refresh the review before attempting another decision.");
      }
      window.location.reload();
    } catch (err) {
      setNeedsRefresh(true);
      setError(err instanceof Error ? err.message : "The decision could not be recorded.");
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 16, display: "grid", gap: 10 }}>
      <label>
        Decision context
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={2000} rows={3} placeholder="Explain the human judgment and intended next step." style={{ width: "100%", marginTop: 8, padding: 10, font: "inherit" }} />
      </label>
      {error ? <p role="alert" className="empty">{error}</p> : null}
      <div className="actions">
        <button className="button" type="button" disabled={busy || needsRefresh || reason.trim().length < 3} onClick={() => decide("approved")}>{busy ? "Recording…" : "Approve proposal"}</button>
        <button className="button secondary" type="button" disabled={busy || needsRefresh || reason.trim().length < 3} onClick={() => decide("rejected")}>Reject proposal</button>
        <button className="button secondary" type="button" disabled={busy || needsRefresh || reason.trim().length < 3} onClick={() => decide("resolved")}>Resolve</button>
        {needsRefresh ? <button className="button secondary" type="button" onClick={() => window.location.reload()}>Refresh review</button> : null}
      </div>
    </div>
  );
}
