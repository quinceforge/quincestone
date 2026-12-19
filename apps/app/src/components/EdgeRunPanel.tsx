"use client";

import { workspaceApiPath } from "@/lib/business-navigation";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { classifyEdgeIntakeFailure, parseEdgeIntakeResult, prepareEdgeIntakeAttempt, type EdgeIntakeAttempt, type EdgeIntakeResult, type EdgeIntakeFailure } from "@/lib/edge-intake-client";

const examples = [
  "I need help with a service request and would like to understand the next step.",
  "Can I book a consultation for next week?",
  "I need a quote for a new project.",
];

export function EdgeRunPanel({ workspace, workspaceId }: { workspace: string; workspaceId: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<EdgeIntakeResult | null>(null);
  const [error, setError] = useState("");
  const [failure, setFailure] = useState<EdgeIntakeFailure | null>(null);
  const [loading, setLoading] = useState(false);

  const pending = useRef<EdgeIntakeAttempt | null>(null);
  const inFlight = useRef(false);

  function startNewRequest() {
    pending.current = null;
    setFullName("");
    setEmail("");
    setMessage("");
    setResult(null);
    setError("");
    setFailure(null);
  }

  async function run() {
    if (inFlight.current || result || failure === "review") return;
    const attempt = prepareEdgeIntakeAttempt({ workspace, full_name: fullName, email, message }, pending.current);
    pending.current = attempt;
    inFlight.current = true;
    setLoading(true);
    setError("");
    setFailure(null);
    try {
      const response = await fetch(workspaceApiPath("/api/interactions/run", workspace), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          full_name: attempt.input.full_name,
          email: attempt.input.email,
          message: attempt.input.message,
          idempotency_key: attempt.idempotencyKey,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setFailure(classifyEdgeIntakeFailure(response.status, payload));
        setError(typeof payload?.error?.message === "string" ? payload.error.message : "The intelligence runtime could not confirm intake.");
        return;
      }
      const confirmed = parseEdgeIntakeResult(payload, workspaceId);
      setResult(confirmed);
      // Re-read the authorized server-rendered interaction list after confirmed intake.
      router.refresh();
    } catch (err) {
      setFailure("retry");
      setError(err instanceof Error ? err.message : "The intelligence runtime is unavailable. Retry the same request.");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  const trace = result?.kind === "trace" ? result.trace : null;
  const uncertain = failure === "retry" || failure === "review";
  const fieldsLocked = loading || !!result || uncertain;
  return (
    <div className="panel" style={{ marginTop: 28 }}>
      <div className="panel-kicker">Real workspace interaction</div>
      <h2>Send a customer request through Edge</h2>
      <p className="empty">This creates or reuses a workspace customer, records the interaction and runs the governed intelligence lifecycle. Consequential actions remain proposals until a human authorizes them.</p>
      <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
        <label>Customer name<input value={fullName} disabled={fieldsLocked} maxLength={160} onChange={(event) => setFullName(event.target.value)} placeholder="Customer name" autoComplete="name" /></label>
        <label>Customer email<input value={email} disabled={fieldsLocked} maxLength={254} onChange={(event) => setEmail(event.target.value)} placeholder="customer@example.com" type="email" autoComplete="email" /></label>
        <label>
          <span className="panel-kicker">Customer request</span>
          <textarea value={message} disabled={fieldsLocked} onChange={(event) => setMessage(event.target.value)} maxLength={2000} rows={5} aria-label="Customer request" style={{ width: "100%", resize: "vertical", padding: 12, font: "inherit" }} />
        </label>
      </div>
      <div className="actions" style={{ marginTop: 12 }}>
        {examples.map((example) => (
          <button key={example} className="button secondary" type="button" disabled={fieldsLocked} onClick={() => setMessage(example)}>Use example</button>
        ))}
        <button className="button" type="button" onClick={run} disabled={loading || !!result || failure === "review" || fullName.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email) || message.trim().length < 3}>
          {loading ? "Running Edge…" : failure === "retry" ? "Retry request" : "Run Edge"}
        </button>
      </div>
      {error ? <div role="alert" className="empty" style={{ marginTop: 14 }}>
        <p>{error}</p>
        {uncertain ? <p>Intake may already exist. Check recent interactions before starting another request.{failure === "retry" ? " Retrying uses the same request reference." : " This request needs review before retrying."}</p> : null}
      </div> : null}
      {result?.kind === "receipt" ? (
        <div role="status" className="record" style={{ marginTop: 22 }}>
          <div><h2>Request already recorded</h2><p className="empty">The original intake was confirmed. No additional request was created.</p><p className="empty">Interaction {result.interactionId} · Trace {result.traceId} · {result.status}</p></div>
        </div>
      ) : null}
      {trace ? (
        <div style={{ display: "grid", gap: 10, marginTop: 22 }} aria-live="polite">
          <div className="record"><div><div className="panel-kicker">Intent</div><h2>{trace.intent.primary}</h2><p className="empty">Confidence {Math.round(trace.intent.confidence * 100)}% · urgency {trace.intent.urgency}</p></div><div className="record-meta">{trace.executionVersion}</div></div>
          <div className="record"><div><div className="panel-kicker">Qualification</div><h2>{trace.qualification.status}</h2><p className="empty">{trace.qualification.reasonCodes.join(" · ")}</p></div><div className="record-meta">{trace.qualification.nextRequiredInformation.length ? "More information" : "Sufficient"}</div></div>
          <div className="record"><div><div className="panel-kicker">Policy</div><h2>{trace.policy.source}</h2><p className="empty">{trace.policy.decisions.map((decision) => decision.result).join(" · ")}</p></div><div className="record-meta">Governed</div></div>
          <div className="record"><div><div className="panel-kicker">Workflow</div><h2>{trace.workflow.name}</h2><p className="empty">{trace.workflow.route}</p></div><div className="record-meta">{trace.workflow.status}</div></div>
          <div className="record"><div><div className="panel-kicker">Action proposal</div><h2>{trace.actionProposal.kind}</h2><p className="empty">{trace.actionProposal.description}</p></div><div className="record-meta">Proposal only</div></div>
          <div className="record"><div><div className="panel-kicker">Outcome</div><h2>{trace.outcome.status}</h2><p className="empty">{trace.outcome.summary}</p></div><div className="record-meta">{trace.escalation.required ? "Human review" : "Recorded"}</div></div>
          <p className="empty">Trace {trace.traceId} · Interaction {trace.interactionId} · Customer {trace.customerId ?? "not linked"}</p>
        </div>
      ) : null}
      {result || uncertain ? <div className="actions"><button className="button secondary" type="button" disabled={loading} onClick={startNewRequest}>{uncertain ? "Discard form and start another request" : "Start new request"}</button></div> : null}
    </div>
  );
}
