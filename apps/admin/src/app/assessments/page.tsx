import { requireAssessmentAuthority } from "@/lib/assessment";
import { decideAssessment } from "./actions";
import { buildInsightDraft } from "@/lib/insight-review";

export const dynamic = "force-dynamic";

// Legacy message JSON and new structured intake are both untrusted submissions.
function parseAssessment(message: string, payload: unknown): Record<string,string> {
  try {
    const source = payload && typeof payload === "object" && "answers" in payload ? payload : JSON.parse(message);
    const answers: unknown = source?.answers;
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) return {};
    const allowed = ["digital_state","demand","leak","qualification","knowledge","policy","outcome"];
    const output: Record<string,string> = {};
    for (const [key,value] of Object.entries(answers)) if (allowed.includes(key) && typeof value === "string" && value.length <= 1200) output[key] = value;
    return output;
  } catch { return {}; }
}

export default async function AssessmentsPage() {
  const authority = await requireAssessmentAuthority().catch(() => null);
  if (!authority) return <main className="main"><div className="content"><div className="eyebrow">EDGE / HUMAN REVIEW</div><h1>Assessment review is fail-closed.</h1><p className="lede">An authorized Quincestone platform operator is required. No assessment data was loaded.</p></div></main>;

  const { supabase } = authority;
  const canDecide = authority.role === "admin";
  const { data: assessments, error } = await supabase.from("assessment_requests").select("id,name,email,company,website,message,assessment_payload,assessment_status,review_notes,reviewed_at,created_at").order("created_at", { ascending: false }).limit(50);
  const queue = (assessments ?? []).filter((item) => ["human_review", "in_review", "changes_requested"].includes(item.assessment_status));
  const history = (assessments ?? []).filter((item) => ["approved", "rejected"].includes(item.assessment_status));

  return <main className="main"><div className="content">
    <div className="header"><div><div className="eyebrow">EDGE / HUMAN REVIEW</div><h1>Assessment control plane.</h1><p className="lede">Review structured intake answers. Operators can inspect evidence; administrators make audited decisions. Legacy records require separate provenance verification.</p></div><div className="status"><div className="status-label">Authority</div><div className="status-value">{canDecide ? "Administrator" : "Operator · read only"}</div></div></div>
    <div className="notice"><strong>Submitted answers are not decisions.</strong><span>Approval, requested changes and rejection are durable decisions and are audited server-side. Verify review provenance before relying on historical status.</span></div>
    {error ? <div className="section"><h2>Queue unavailable</h2><p className="lede">Assessment records could not be loaded. Check the qualified database configuration.</p></div> : <>
      <div className="grid"><section className="section"><span className="nav-label">WAITING</span><h2>{queue.length}</h2><p>Assessments awaiting platform judgment.</p></section><section className="section"><span className="nav-label">RECORDED APPROVAL</span><h2>{history.filter((x) => x.assessment_status === "approved").length}</h2><p>Recorded approvals; audit provenance must be verified before relying on them.</p></section><section className="section"><span className="nav-label">REJECTED</span><h2>{history.filter((x) => x.assessment_status === "rejected").length}</h2><p>Recorded rejections; audit provenance must be verified.</p></section></div>
      <section className="section"><div className="section-heading"><div><div className="eyebrow">REVIEW QUEUE</div><h2>Public Edge assessments</h2></div><span>{queue.length} active</span></div>
        {queue.length === 0 ? <p className="lede">No assessments are waiting for human review.</p> : <div className="commerce-product-list">{queue.map((assessment) => { const answers = parseAssessment(assessment.message, assessment.assessment_payload); const draft = buildInsightDraft(answers); return <article className="commerce-product-row" key={assessment.id}><div><span className="product-collection">REVIEW · {assessment.assessment_status.replace("_", " ")}</span><h3>{assessment.company || assessment.name}</h3><p>{assessment.email} · {assessment.website || "No website"}</p><p className="lede">Customer-reported answers only. Verify business records before estimating impact.</p><details><summary>Preliminary review draft (unverified)</summary>{draft.findings.map((finding) => <div key={finding.area}><h4>{finding.area}</h4><p>{finding.evidence}</p><p>{finding.recommendation}</p><p>{finding.verification}</p></div>)}{draft.limitations.map((limitation) => <p key={limitation}>{limitation}</p>)}</details><details><summary>Open assessment evidence</summary><div className="assessment-evidence">{Object.entries(answers).map(([key, value]) => <div key={key}><small>{key.replaceAll("_", " ")}</small><p>{value || "—"}</p></div>)}</div></details></div><div className="product-lifecycle"><strong>Human review</strong><small>{new Date(assessment.created_at).toLocaleString()}</small>{canDecide ? <form action={decideAssessment}><input type="hidden" name="assessment_id" value={assessment.id} /><label>Reviewer decision note<textarea name="notes" rows={3} required minLength={10} maxLength={4000} /></label><label>Verified evidence and observations<textarea name="evidence" rows={3} maxLength={4000} /></label><label>Recommended next actions<textarea name="recommendation" rows={3} maxLength={4000} /></label><label>Limitations and unresolved questions<textarea name="limitations" rows={3} maxLength={4000} /></label><small>Approval requires all three report fields. It does not confirm payment or authorize delivery.</small><div className="assessment-actions"><button className="text-button" name="decision" value="changes_requested" type="submit">Request changes</button><button className="text-button" name="decision" value="rejected" type="submit">Reject</button><button className="button" name="decision" value="approved" type="submit">Approve →</button></div></form> : <p>Administrator decision required.</p>}</div></article>; })}</div>}
      </section>
      {history.length > 0 && <section className="section"><div className="eyebrow">DECISION HISTORY</div><h2>Recent recorded decisions</h2><div className="commerce-product-list">{history.slice(0, 12).map((assessment) => <div className="commerce-product-row" key={assessment.id}><div><span className="product-collection">{assessment.assessment_status}</span><h3>{assessment.company || assessment.name}</h3><p>{assessment.email}</p><p>{assessment.review_notes || "No review note recorded."}</p></div><div className="product-lifecycle"><small>{assessment.reviewed_at ? new Date(assessment.reviewed_at).toLocaleString() : "Recorded"}</small></div></div>)}</div></section>}
    </>}
  </div></main>;
}
