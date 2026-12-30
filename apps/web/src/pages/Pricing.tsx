import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import "../p6-conversion.css";
import { applySeo } from "../seo";

export function Pricing() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const assessment = params.get("assessment") || "";
  const cancelled = params.get("checkout") === "cancelled";

  useEffect(() => {
    applySeo({
      title: "Quincestone Implementation — Reviewed Engagement",
      description: "Discuss a reviewed implementation engagement after your Quincestone assessment.",
      path: "/pricing",
      noindex: true,
    });
  }, []);


  return <section className="p6-page"><p className="eyebrow">QUINCESTONE / NEXT STEP</p><h1>Plan your implementation.</h1><p className="lede">Your assessment identifies where the journey needs structure. Any implementation scope and commercial terms require explicit agreement.</p>{cancelled && <div className="p6-notice" role="status">Checkout returned without a confirmed payment. This browser return does not establish whether a charge occurred.</div>}<div className="p6-price"><div><span className="p6-kicker">INITIAL IMPLEMENTATION</span><h2>Quincestone implementation</h2><p>Implementation scope and any applicable fees must be confirmed before a commercial commitment. Online checkout is unavailable until the engagement and ownership are verified.</p></div><div className="p6-price__action"><strong>Arrange a reviewed implementation</strong><a className="button" href="mailto:hello@quincestone.com">Contact Quincestone</a>{!assessment && <small>Complete an assessment before discussing the next step.</small>}</div></div><p className="p6-trust">Do not send payment details by email. Quincestone will confirm the next step after review.</p><Link className="text-link" to="/assessment">Return to assessment →</Link></section>;
}
