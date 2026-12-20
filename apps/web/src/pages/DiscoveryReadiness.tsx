import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { applySeo } from "../seo";
import { buildFreeSummary, buildReview, checks, publicUrl, reviewObservations, validateFeed, type Observation, type Observations } from "../lib/discovery-readiness";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import "../discovery-readiness.css";

export function DiscoveryReadiness() {
  useEffect(() => applySeo({ title: "Quincestone Edge — Commerce discovery readiness", description: "Review product information and request a human-reviewed discovery assessment.", path: "/edge/discovery" }), []);
  const [observations, setObservations] = useState<Observations>({});
  const [feed, setFeed] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [pilotToken, setPilotToken] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [showSummary, setShowSummary] = useState(false);
  const pending = useRef<{ id: string; payload: string; token: string } | null>(null);
  const inFlight = useRef(false);
  const result = useMemo(() => validateFeed(feed), [feed]);
  const review = useMemo(() => reviewObservations(observations), [observations]);
  const valid = name.trim().length >= 2 && company.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(email.trim()) && (!website.trim() || publicUrl(website.trim())) && /^[0-9a-f]{64}$/.test(pilotToken.trim()) && consent;
  function update(key: (typeof checks)[number][0], patch: Partial<Observation>) { setObservations(current => ({ ...current, [key]: { state: "not_assessed", evidence: "", ...current[key], ...patch } })); }
  async function requestReview() {
    if (!valid || inFlight.current || reference) return;
    if (!isSupabaseConfigured || !supabase) { setError("Online review is unavailable. Your entries are retained. Contact hello@quincestone.com."); return; }
    inFlight.current = true; setBusy(true); setError("");
    try {
      const data = { name: name.trim(), email: email.trim().toLowerCase(), company: company.trim(), website: website.trim(), company_site: honeypot, consent, review: buildReview(observations, result) };
      const payload = JSON.stringify(data);
      const token = pilotToken.trim();
      if (!pending.current || pending.current.payload !== payload || pending.current.token !== token) pending.current = { id: crypto.randomUUID(), payload, token };
      const response = await supabase.rpc("submit_discovery_readiness", { request_id: pending.current.id, payload: data, pilot_token: token });
      if (response.error?.code === "PT403") { setError("This invitation is unavailable. Check your work email and private invitation, or ask Quincestone for a replacement. Your entries are retained."); return; }
      if (response.error?.code === "PT429") { setError("The review intake limit has been reached. Your entries are retained. Try again later or contact hello@quincestone.com."); return; }
      if (response.error?.code === "PT422") { setError("Combined evidence is too long for review. Shorten the evidence entries and try again. Your entries are retained."); return; }
      if (response.error || response.data !== pending.current.id) { setError("The review request was not confirmed. Your entries are retained; retry without changes or contact Quincestone."); return; }
      setReference(response.data);
      setPilotToken("");
      pending.current = null;
    } catch {
      setError("The review request was not confirmed. Your entries are retained; retry without changes or contact Quincestone.");
    } finally { inFlight.current = false; setBusy(false); }
  }
  if (reference) return <section className="discovery-readiness"><p className="eyebrow">QUINCESTONE EDGE</p><h1>Review requested.</h1><p role="status">Your request was recorded for human review. This is not provider approval, a paid engagement, or a guarantee of discovery.</p><p>Reference: <strong>{reference}</strong></p><Link className="button" to="/edge">Return to Edge</Link></section>;
  return <section className="discovery-readiness">
    <p className="eyebrow">QUINCESTONE EDGE / DISCOVERY</p><h1>Prepare your business for AI discovery.</h1><p className="lede">Check catalogue format and record business evidence. Invited merchants can request a human-reviewed implementation proposal. This does not crawl your site, publish a feed, verify rankings, or activate shopping channels.</p>
    <fieldset disabled={busy}><legend>Business information</legend><div className="discovery-grid"><label>Your name<input value={name} onChange={e=>setName(e.target.value)} maxLength={100} autoComplete="name" required /></label><label>Work email<input value={email} onChange={e=>setEmail(e.target.value)} type="email" maxLength={254} autoComplete="email" required /></label><label>Business name<input value={company} onChange={e=>setCompany(e.target.value)} maxLength={120} autoComplete="organization" required /></label><label>Website (optional)<input value={website} onChange={e=>setWebsite(e.target.value)} type="url" maxLength={300} placeholder="https://example.com" /></label></div><div hidden><label>Company site<input value={honeypot} onChange={e=>setHoneypot(e.target.value)} tabIndex={-1} autoComplete="off" /></label></div></fieldset>
    <fieldset disabled={busy}><legend>Evidence checklist</legend><p>Record what you have inspected. Evidence without an observation remains unassessed; observations are merchant-supplied, not independently verified.</p>{checks.map(([key,label,description])=><div key={key} className="discovery-check"><div><label htmlFor={key+"-state"}>{label}</label><p>{description}</p></div><select id={key+"-state"} value={observations[key]?.state ?? "not_assessed"} onChange={e=>update(key,{state:e.target.value as Observation["state"]})}><option value="not_assessed">Not assessed</option><option value="observed">Observed</option><option value="missing">Missing</option></select><label><span className="sr-only">{label} evidence</span><input placeholder="Public evidence or observation" maxLength={160} value={observations[key]?.evidence ?? ""} onChange={e=>update(key,{evidence:e.target.value})} /></label></div>)}
    <p role="status">Observed: {review.filter(x=>x.state==="observed").length} · Missing: {review.filter(x=>x.state==="missing").length} · Unassessed: {review.filter(x=>x.state==="not_assessed").length}</p></fieldset>
    <fieldset disabled={busy}><legend>Product feed format</legend><p>Optional JSONL, up to 500 product records and 200,000 characters. Raw product data remains in this browser; only summary counts are included with your review request. Do not paste secrets or private customer information.</p><label htmlFor="discovery-feed">Product JSONL</label><textarea id="discovery-feed" rows={7} maxLength={200001} value={feed} onChange={e=>setFeed(e.target.value)} /><p role="status">{result.status.replaceAll("_"," ")} · {result.validRows} of {result.rows} rows pass local checks. This is not complete provider validation.</p>{result.issues.length > 0 && <ul className="discovery-issues">{result.issues.map((issue,i)=><li key={i}>Row {issue.row}, {issue.field}: {issue.message}</li>)}</ul>}<p><a href="https://developers.openai.com/commerce/specs/file-upload/products" target="_blank" rel="noreferrer">Published product feed schema</a></p></fieldset>
    <section className="discovery-summary" aria-labelledby="discovery-summary-title"><h2 id="discovery-summary-title">Free readiness summary</h2><p>Generate a local summary of your checklist and format results. No business details, account or submission required.</p><button className="button" type="button" aria-expanded={showSummary} aria-controls="discovery-summary-output" onClick={()=>setShowSummary(value=>!value)}>{showSummary?"Hide free summary":"Show free summary"}</button><div id="discovery-summary-output" hidden={!showSummary}>{showSummary && <><label htmlFor="discovery-summary-text">Your local summary (select and copy)</label><textarea id="discovery-summary-text" readOnly rows={12} value={buildFreeSummary(observations,result)}/></>}</div></section>
    <fieldset disabled={busy}><legend>Merchant pilot invitation</legend><p>The free readiness summary does not need an invitation. To submit for human review, use the private code issued for your work email. It expires after seven days. Do not share it or put it in a URL.</p><label>Private invitation code<input value={pilotToken} onChange={e=>setPilotToken(e.target.value)} type="password" autoComplete="off" maxLength={64} spellCheck={false} /></label></fieldset>
    <label className="discovery-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)} /> I agree to share the entered business details, evidence and summary with Quincestone for human review.</label>
    <p>Requesting a review does not create a subscription or charge. A paid pilot will require separately agreed scope and terms.</p>
    {error && <p role="alert" className="discovery-error">{error}</p>}
    <button className="button" type="button" disabled={!valid || busy} onClick={requestReview}>{busy?"Submitting…":"Request human review"}</button>
  </section>;
}
