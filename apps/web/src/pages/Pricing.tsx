import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import "../p6-conversion.css";
import { applySeo } from "../seo";

export function Pricing() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const cancelled = params.get("checkout") === "cancelled";

  useEffect(() => {
    applySeo({
      title: "Quincestone Implementation — Reviewed Engagement",
      description: "Discuss a reviewed implementation engagement after your Quincestone assessment.",
      path: "/pricing",
      noindex: true,
    });
  }, []);


  return <section className="p6-page"><p className="eyebrow">QUINCESTONE / NEXT STEP</p><h1>Plan your implementation.</h1><p className="lede">An assessment helps identify where your business journey needs structure. Any implementation scope and commercial terms require explicit agreement.</p>{cancelled && <div className="p6-notice" role="status">Checkout returned without a confirmed payment. This browser return does not establish whether a charge occurred.</div>}<div className="p6-price"><div><span className="p6-kicker">INITIAL IMPLEMENTATION</span><h2>Quincestone implementation</h2><p>Implementation scope and any applicable fees must be confirmed before a commercial commitment. Online checkout is unavailable until the engagement and ownership are verified.</p></div><div className="p6-price__action"><strong>Arrange a reviewed implementation</strong><Link className="button" to="/apply">Request an implementation review</Link><Link className="text-link" to="/contact">Contact Quincestone →</Link><small>Have your assessment reference ready if you have one.</small></div></div><section className="qs040-review-steps" aria-label="Implementation review steps"><h2>What happens before an engagement?</h2><ol><li><strong>Review the need.</strong> Confirm your goal and existing systems.</li><li><strong>Agree the scope.</strong> Define deliverables, responsibilities and acceptance criteria.</li><li><strong>Confirm commercial terms.</strong> Receive an agreed proposal before any payment.</li></ol></section><p className="p6-trust">Do not send payment details by email. Quincestone will confirm the next step after review.</p><Link className="text-link" to="/assessment">Return to assessment →</Link></section>;
}
