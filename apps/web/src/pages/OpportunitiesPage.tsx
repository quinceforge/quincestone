import { useEffect } from "react";
import { Link } from "react-router-dom";
import { applySeo } from "../seo";

const paths = [
  { title: "Discover product demand", summary: "Explore useful products, customer needs and potential gaps before making inventory commitments.", next: "Explore Commerce", to: "/commerce" },
  { title: "Source and distribute", summary: "Assess sourcing, supplier suitability, distribution routes and commercial constraints. Availability and terms require verification.", next: "Discuss sourcing", to: "/contact" },
  { title: "Build or modernize a business", summary: "Clarify your customer journey, digital foundation, conversion opportunities and the operating work behind them.", next: "Explore Business", to: "/business" },
  { title: "Structure a commercial partnership", summary: "Explore qualified projects, partnership proposals and negotiated terms with human approval before commitments.", next: "Explore Deals", to: "/deal" },
] as const;

export function OpportunitiesPage() {
  useEffect(() => applySeo({
    title: "Business and Commerce Opportunities — Quincestone",
    description: "Explore product discovery, sourcing, distribution, business infrastructure and commercial partnership pathways with Quincestone.",
    path: "/opportunities",
  }), []);
  return <div className="detail-page detail-page--opportunities">
    <section className="detail-hero">
      <p className="eyebrow">QUINCESTONE / OPPORTUNITIES</p>
      <h1>Find the next opportunity worth building.</h1>
      <p>From useful products and responsible sourcing to stronger business operations and structured partnerships, Quincestone helps turn an idea into an opportunity that can be evaluated.</p>
      <div className="actions"><Link className="button" to="/assessment">Start an assessment</Link><a className="text-link" href="https://shop.quincestone.com">Explore the Shop →</a></div>
    </section>
    <section className="detail-instrument" aria-labelledby="opportunity-paths-title">
      <div className="detail-instrument__intro">
        <p className="eyebrow">CHOOSE YOUR PATH</p>
        <h2 id="opportunity-paths-title">Four ways to move forward.</h2>
        <p>Choose what you want to explore. Every pathway starts with the real need, commercial fit and evidence available today.</p>
      </div>
      <div className="belief-grid">{paths.map((path, index) => <article key={path.title}>
        <span>{String(index + 1).padStart(2, "0")}</span>
        <h2>{path.title}</h2><p>{path.summary}</p>
        <Link className="text-link" to={path.to}>{path.next} →</Link>
      </article>)}</div>
    </section>
    <section className="detail-rule">
      <p className="eyebrow">COMMERCIAL INTEGRITY</p>
      <h2>Assess before committing.</h2>
      <p>Opportunity exploration is not a guarantee of supplier availability, revenue, partnership acceptance or investment returns. Quincestone qualifies proposals and records decisions before any authorized commitment.</p>
    </section>
    <section className="detail-cta"><h2>Have an opportunity in mind?</h2><p>Tell us what you want to build, source or improve. We will start by understanding the practical next step.</p><Link className="button" to="/assessment">Start an assessment</Link></section>
  </div>;
}
