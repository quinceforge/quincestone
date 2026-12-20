import { useLocation, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import "../p6-conversion.css";
import "../qds-pricing.css";
import { applySeo } from "../seo";

export function Pricing() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const assessment = params.get("assessment") || "";
  const cancelled = params.get("checkout") === "cancelled";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    applySeo({
      title: "Quincestone — Pricing and commercial services",
      description: "Explore commercial options across Quincestone and continue an assessed implementation.",
      path: "/pricing",
    });
  }, []);

  async function checkout() {
    if (busy) return;
    if (!assessment) {
      setError("Return to your assessment and submit it before continuing.");
      return;
    }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/create-checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assessmentReference: assessment }) });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Checkout is unavailable.");
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout is unavailable. Please try again.");
      setBusy(false);
    }
  }

  if (!assessment && !cancelled) return <section className="qds-pricing"><header><h1>Commerce, built around your needs.</h1><p>Explore the right commercial path. Product prices, implementation scope and negotiated terms are confirmed through the relevant service.</p></header><div className="qds-commercial-list">{[["Commerce & Shop","Product pricing","Explore products and their listed prices.","/commerce","Explore Commerce"],["Business","Scoped implementation","Discuss your requirements before agreeing scope and fees.","/assessment","Start an assessment"],["Edge","Assessment-led access","Explore governed intelligence and implementation requirements.","/edge","Explore Edge"],["Deals","Negotiated terms","Discuss commercial opportunities and agree terms before committing.","/deal","Explore Deals"]].map(([name,model,description,path,action]) => <article key={name}><div><h2>{name}</h2><p>{model}</p></div><div><p>{description}</p><Link to={path} className="text-link">{action} →</Link></div></article>)}</div><footer><h2>Need a commercial conversation?</h2><Link className="button" to="/contact">Contact Quincestone</Link></footer></section>;
  return <section className="p6-page qds-pricing qds-pricing-checkout"><p className="eyebrow">QUINCESTONE / NEXT STEP</p><h1>Turn the assessment into a practical implementation.</h1><p className="lede">Your assessment identifies where the journey needs structure. Any implementation scope and commercial terms require explicit agreement.</p>{cancelled && <div className="p6-notice" role="status">Checkout returned without a confirmed payment. This browser return does not establish whether a charge occurred.</div>}<div className="p6-price"><div><span className="p6-kicker">INITIAL IMPLEMENTATION</span><h2>Quincestone implementation</h2><p>Implementation scope and any applicable fees must be confirmed before a commercial commitment.</p></div><div className="p6-price__action"><strong>Continue to secure checkout</strong><button className="button" onClick={checkout} disabled={busy || !assessment}>{busy ? "Opening checkout…" : "Continue to Stripe"}</button>{!assessment && <small>Assessment reference required.</small>}{error && <p className="form-status" role="alert">{error}</p>}</div></div><p className="p6-trust">Payments are processed by Stripe. Quincestone does not receive your card details.</p><Link className="text-link" to="/assessment">Return to assessment →</Link></section>;
}
