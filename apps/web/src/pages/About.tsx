import { useEffect } from "react";
import { ActionLink, CtaBand, PageHero, Reveal, SectionHead } from "../components/corporate";
import { applySeo } from "../seo";

const principles = [
  ["Evidence before claims", "We publish what is implemented and verified. Plans are called plans. Demonstrations are labelled as demonstrations."],
  ["Authority before action", "Understanding a request does not authorize acting on it. Policy, permissions and human review decide what may happen."],
  ["One identity, clear boundaries", "One Quincestone Account for people, separate authorization for businesses and operators. Convenience never collapses those boundaries."],
  ["Human judgment where it matters", "Automation handles the routine. Consequential, ambiguous or sensitive decisions stop for an accountable person."],
  ["Build vertically, then scale", "We finish one complete, working path before widening it, and we scale what outcomes prove, not what looks impressive."],
] as const;

const refuse = ["Customers or testimonials", "Reviews, ratings or stock levels", "Metrics, awards or certifications", "Integrations that are not connected", "Payments a browser merely reported", "Capabilities that are still planned"];

const structure = [
  ["Institution", "quincestone.com", "Company identity, trust, editorial and routing to the right product."],
  ["Products", "Shop · Deals", "Fixed-price commerce and negotiated commerce, as peers."],
  ["Identity and operations", "Account · Business OS · Admin", "Personal identity, authorized business workspaces and the internal control plane."],
  ["Quincestone Core", "Edge and governed execution", "Intelligence, knowledge, policy, workflow, human review, events and outcomes shared beneath every product."],
] as const;

export function AboutPage() {
  useEffect(() => applySeo({ title: "About Quincestone | Mission, vision and operating philosophy", description: "Quincestone is a commerce-first technology company building trusted products for customers and businesses, from Nigeria for international markets.", path: "/about" }), []);
  return <div className="cx-page">
    <PageHero eyebrow="About Quincestone" title="We build the infrastructure of trusted commerce." lede="Quincestone is a commerce-first technology company. We build Quincestone Shop for considered products, help businesses build and run their digital operations, and develop the platform that connects both, starting in Nigeria and built for international markets."
      aside={<dl className="cx-facts"><div><dt>Focus</dt><dd>Commerce, business infrastructure and governed intelligence</dd></div><div><dt>Products</dt><dd>Shop, Deals, Business OS, Account, Edge</dd></div><div><dt>Home market</dt><dd>Nigeria, with international expansion as the long-term plan</dd></div><div><dt>Contact</dt><dd><a href="mailto:hello@quincestone.com">hello@quincestone.com</a></dd></div></dl>}>
      <ActionLink to="/ecosystem">See the ecosystem</ActionLink>
      <ActionLink to="/contact" variant="secondary">Contact us</ActionLink>
    </PageHero>

    <section className="cx-section">
      <div className="cx-container cx-mv">
        <Reveal className="cx-mv__item"><p className="cx-eyebrow">Mission</p><p className="cx-statement">Make commerce more trustworthy and more useful for the people and businesses who depend on it.</p></Reveal>
        <Reveal className="cx-mv__item" delay={80}><p className="cx-eyebrow">Vision</p><p className="cx-statement">A connected commerce ecosystem, built from Nigeria, that customers and businesses anywhere can rely on.</p></Reveal>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Identity" title="Why Quincestone exists.">
          <p>Interest alone does not create value. Between a person's need and a good outcome sit products, sellers, payments, agreements and operations. When those systems are improvised, trust breaks. Quincestone builds them to be dependable: clear about what they know, explicit about who may decide, and honest about what is finished.</p>
        </SectionHead>
      </div>
    </section>

    <section className="cx-section cx-paper" data-qs-theme="light">
      <div className="cx-container">
        <SectionHead eyebrow="Operating philosophy" title="Understand demand. Operate what happens next. Scale what works." />
        <ol className="cx-numbered">
          {principles.map(([title, text], index) => <li key={title}><Reveal delay={index * 40}><span className="cx-tile__index">{String(index + 1).padStart(2, "0")}</span><h3 className="cx-h3">{title}</h3><p>{text}</p></Reveal></li>)}
        </ol>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="How we are organized" title="One company. Clear product boundaries.">
          <p>Every product is independently owned and deployed, and all of them run on one canonical backend with one identity authority. That is how the ecosystem stays coherent without becoming one tangled application.</p>
        </SectionHead>
        <div className="cx-layers">
          {structure.map(([layer, members, text], index) => <Reveal key={layer} className="cx-layer" delay={index * 50}><span className="cx-label">{layer}</span><strong>{members}</strong><p>{text}</p></Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container cx-split">
        <Reveal><p className="cx-eyebrow">What we refuse to fake</p><h2 className="cx-h2">Credibility is earned one verified claim at a time.</h2></Reveal>
        <Reveal delay={80}><ul className="cx-checklist cx-checklist--negative">{refuse.map((item) => <li key={item}>{item}</li>)}</ul></Reveal>
      </div>
    </section>

    <CtaBand eyebrow="Work with us" title="Build, sell or partner with Quincestone.">
      <ActionLink to="/business">For businesses</ActionLink>
      <ActionLink to="/contact?reason=platform-integration" variant="secondary">Partnerships</ActionLink>
    </CtaBand>
  </div>;
}
