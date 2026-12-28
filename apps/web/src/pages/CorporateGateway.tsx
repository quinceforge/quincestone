import { useState } from "react";
import { Link } from "react-router-dom";
import "./corporate-gateway.css";

const capabilities = [
  { title: "Commerce", description: "Discover products and commercial opportunities.", href: "/commerce" },
  { title: "Business", description: "Build digital experiences and stronger operations.", href: "/business" },
  { title: "Edge", description: "Connect customer requests to governed workflows.", href: "/edge" },
  { title: "Deals", description: "Explore structured sourcing and commercial engagement.", href: "/deal" },
] as const;

const outcomes = [
  { title: "Attract more customers", description: "Improve your digital presence and create clearer customer journeys.", href: "/business", action: "Explore digital services" },
  { title: "Automate repetitive work", description: "Assess routine requests, business rules and the right human handoffs.", href: "/edge", action: "Explore Edge" },
  { title: "Launch or improve a store", description: "Explore storefronts, product discovery and purchasing journeys.", href: "/commerce", action: "Explore commerce" },
  { title: "Organize business operations", description: "Identify operational gaps and define a practical next step.", href: "/assessment", action: "Start an assessment" },
] as const;

const stages = [
  { title: "Understand", heading: "Request captured", description: "Preserve the customer’s request: 100 units, with product specifications and delivery requirements still to be confirmed." },
  { title: "Qualify", heading: "Context needed", description: "Confirm the product, destination, required delivery date and budget. No supplier availability is assumed." },
  { title: "Review", heading: "Permission before action", description: "A person must verify sourcing options, price and authority before a commercial commitment." },
  { title: "Route", heading: "Proposed next step", description: "Prepare a sourcing brief for an authorized reviewer. No order, payment or supplier contact is executed." },
] as const;

const services = [
  ["Digital experiences", "Websites, applications and online storefronts."],
  ["Customer journeys", "Clearer discovery, accessible experiences and conversion paths."],
  ["Business infrastructure", "Practical launch planning and connected operating systems."],
  ["Intelligent operations", "Workflow design, automation and ongoing improvement."],
] as const;

function Arrow() {
  return <span aria-hidden="true" className="qs-gateway-arrow">↗</span>;
}

function EdgeIllustration() {
  const [step, setStep] = useState(0);
  const stage = stages[step];
  return <div className="qs-gateway-console">
    <div className="qs-gateway-console-top"><strong>Quincestone Edge</strong><span>Illustration</span></div>
    <div className="qs-gateway-console-body">
      <p className="qs-gateway-kicker">Customer request</p>
      <blockquote>“I need a supplier for 100 units of this product.”</blockquote>
      <div className="qs-gateway-stage-list" role="tablist" aria-label="Edge demonstration stages">
        {stages.map((item, index) => <button key={item.title} type="button" role="tab" id={`experience-stage-${index}`} aria-controls="experience-stage-panel" aria-selected={step === index} tabIndex={step === index ? 0 : -1} onClick={() => setStep(index)}>{item.title}</button>)}
      </div>
      <div id="experience-stage-panel" className="qs-gateway-stage-panel" role="tabpanel" aria-labelledby={`experience-stage-${step}`} tabIndex={0}>
        <h3>{stage.heading}</h3><p>{stage.description}</p>
      </div>
      <p className="qs-gateway-disclaimer">Illustrative workflow only. No live customer data or executed actions.</p>
    </div>
  </div>;
}

function OutcomeSelector() {
  const [selected, setSelected] = useState(0);
  const outcome = outcomes[selected];
  return <div className="qs-gateway-outcomes">
    <div className="qs-gateway-options" role="tablist" aria-label="Business outcomes">
      {outcomes.map((item, index) => <button type="button" key={item.title} role="tab" id={`experience-outcome-${index}`} aria-controls="experience-outcome-panel" aria-selected={selected === index} tabIndex={selected === index ? 0 : -1} onClick={() => setSelected(index)}>{item.title}<Arrow /></button>)}
    </div>
    <div className="qs-gateway-outcome-panel" id="experience-outcome-panel" role="tabpanel" aria-labelledby={`experience-outcome-${selected}`} tabIndex={0}>
      <h3>{outcome.title}</h3><p>{outcome.description}</p><Link className="qs-gateway-primary" to={outcome.href}>{outcome.action}<Arrow /></Link>
    </div>
  </div>;
}

export function CorporateGateway() {
  return <div className="qs-gateway">
    <section className="qs-gateway-hero" aria-label="Quincestone homepage overview">
      <div className="qs-gateway-container">
        <div className="qs-gateway-hero-grid">
          <div><h1 id="gateway-title">Intent<br /><span>into outcomes.</span></h1>
            <p className="qs-gateway-lede">Technology, commerce and intelligent business infrastructure built to move people and organizations forward.</p>
            <div className="qs-gateway-actions"><Link className="qs-gateway-primary" to="/business">Explore Business services<Arrow /></Link><a className="qs-gateway-secondary" href="https://shop.quincestone.com">Visit the Shop<Arrow /></a></div>
          </div>
          <div className="qs-gateway-material" aria-hidden="true"><div className="qs-gateway-material-plane"/><div className="qs-gateway-material-plane qs-gateway-material-plane--second"/><div className="qs-gateway-material-light"/></div>
        </div>
        <ol className="qs-gateway-flow" aria-label="Operating model">{["Intent", "Decision", "Action", "Outcome"].map(stage => <li key={stage}>{stage}</li>)}</ol>
      </div>
    </section>

    <section className="qs-gateway-section" aria-labelledby="gateway-ecosystem">
      <div className="qs-gateway-container">
        <p className="qs-gateway-eyebrow">One Quincestone</p>
        <h2 id="gateway-ecosystem">One company. Connected capabilities.</h2>
        <p className="qs-gateway-intro">Different needs, one connected ecosystem for commerce, digital experiences and business infrastructure.</p>
        <div className="qs-gateway-grid">{capabilities.map(item => <Link className="qs-gateway-card" key={item.title} to={item.href}><span className="qs-gateway-card-top"><h3>{item.title}</h3><Arrow /></span><p>{item.description}</p></Link>)}</div>
        <Link className="qs-gateway-link" to="/platform">Explore the operating model <Arrow /></Link>
      </div>
    </section>

    <section className="qs-gateway-section qs-gateway-section--subtle" aria-labelledby="gateway-commerce">
      <div className="qs-gateway-container">
        <p className="qs-gateway-eyebrow">Quincestone Commerce</p>
        <h2 id="gateway-commerce">Better products. Better value.</h2>
        <p className="qs-gateway-intro">Explore products for everyday life and work, or discuss sourcing and structured commercial opportunities.</p>
        <div className="qs-gateway-commerce">
          <article className="qs-gateway-commerce-card"><div className="qs-gateway-commerce-visual qs-gateway-commerce-visual--shop" aria-hidden="true"><span/><span/><span/></div><div><h3>Shop</h3><p>Discover products across Drive, Home, Pet, Travel and Work.</p><a className="qs-gateway-link" href="https://shop.quincestone.com">Explore Shop <Arrow /></a></div></article>
          <article className="qs-gateway-commerce-card"><div className="qs-gateway-commerce-visual qs-gateway-commerce-visual--deals" aria-hidden="true"><span/><span/><span/></div><div><h3>Deals</h3><p>Explore sourcing requests and negotiated commercial engagement.</p><Link className="qs-gateway-link" to="/deal">Explore Deals <Arrow /></Link></div></article>
        </div>
        <p className="qs-gateway-note">Supplier procurement and automated fulfillment capabilities are introduced only when independently verified and available.</p>
      </div>
    </section>

    <section className="qs-gateway-section" aria-labelledby="gateway-business">
      <div className="qs-gateway-container qs-gateway-split">
        <div><p className="qs-gateway-eyebrow">Quincestone Business</p><h2 id="gateway-business">Build and operate a better business.</h2><p>Establish the digital foundation, improve customer journeys and connect work to measurable outcomes. Every engagement is scoped to your actual needs and delivery capacity.</p><Link className="qs-gateway-primary" to="/contact">Discuss your business <Arrow /></Link></div>
        <div className="qs-gateway-services">{services.map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</div>
      </div>
    </section>

    <section className="qs-gateway-section qs-gateway-dark" aria-labelledby="gateway-edge">
      <div className="qs-gateway-container qs-gateway-split">
        <div><p className="qs-gateway-eyebrow">Quincestone Edge</p><h2 id="gateway-edge">Intelligence at the point of interaction.</h2><p>Edge is designed to connect customer requests to structured business workflows, with explicit permissions and human review where required.</p><Link className="qs-gateway-link" to="/edge">Explore Edge <Arrow /></Link><Link className="qs-gateway-link" to="/demo/experience">See the full demonstration <Arrow /></Link></div>
        <EdgeIllustration />
      </div>
    </section>

    <section className="qs-gateway-section" aria-labelledby="gateway-outcome">
      <div className="qs-gateway-container"><p className="qs-gateway-eyebrow">Find your next step</p><h2 id="gateway-outcome">What would you like to achieve?</h2><p className="qs-gateway-intro">Choose the need closest to your business.</p><OutcomeSelector /></div>
    </section>

    <section className="qs-gateway-section qs-gateway-section--subtle" aria-labelledby="gateway-trust">
      <div className="qs-gateway-container qs-gateway-split"><div><p className="qs-gateway-eyebrow">Trust and responsibility</p><h2 id="gateway-trust">Automation should know <em>when to stop.</em></h2></div><div><p>Consequential or uncertain decisions require clear authority. We distinguish demonstrations from live services and retain human judgment where it matters.</p><div className="qs-gateway-boundary"><span>Request</span><span>Policy</span><strong>Human review</strong></div><Link className="qs-gateway-link" to="/security">How we approach security <Arrow /></Link><Link className="qs-gateway-link" to="/escalations">Explore human review <Arrow /></Link></div></div>
    </section>

    <section className="qs-gateway-final" aria-labelledby="gateway-next"><div className="qs-gateway-container"><h2 id="gateway-next">Let’s move forward.</h2><p>Find the right products or start a conversation about your business.</p><div className="qs-gateway-actions"><Link className="qs-gateway-primary" to="/contact">Start a business conversation <Arrow /></Link><a className="qs-gateway-secondary" href="https://shop.quincestone.com">Explore the Shop <Arrow /></a></div></div></section>
  </div>;
}
