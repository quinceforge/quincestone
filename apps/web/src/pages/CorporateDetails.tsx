import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { navigateTabs } from "../lib/tab-navigation";
import { applySeo } from "../seo";

const edgeLayers = [
  ["Facts", "What the person or connected system actually supplied. Facts remain separate from interpretation."],
  ["Intelligence", "A traceable interpretation of intent, context, fit and the decision that may be needed."],
  ["Policy", "The explicit authority boundary: what may proceed, what must stop and who can decide."],
  ["Next action", "A proposed, owned route. No consequential side effect occurs without the required authority."],
] as const;

export function EdgePage() {
  const [active, setActive] = useState(0);
  useEffect(() => applySeo({ title: "Quincestone Edge — Intelligence with an authority boundary", description: "Understand requests, apply approved knowledge and policy, route the next action, and preserve human judgment.", path: "/edge" }), []);
  return <div className="detail-page detail-page--edge">
    <section className="detail-hero"><p className="eyebrow">QUINCESTONE EDGE</p><h1>Intelligence with an authority boundary.</h1><p>Edge sits between customer interaction and business operations. It understands the request, uses approved knowledge, evaluates policy and proposes what happens next—without pretending every decision belongs to automation.</p><div className="actions"><Link className="button" to="/assessment">Start with an assessment</Link><Link className="text-link" to="/operate">See the operating model →</Link></div></section>
    <section className="detail-instrument"><div className="detail-instrument__intro"><p className="eyebrow">ILLUSTRATIVE INTERACTION</p><h2>A request enters. Select a layer to inspect the decision.</h2><p>This demonstration uses fictional, deterministic content. It is not connected to customer activity.</p></div><div className="edge-instrument"><div className="edge-request"><small>OBSERVED INPUT</small><strong>“I need help deciding what happens next.”</strong></div><div className="edge-layer-tabs" role="tablist" aria-label="Edge decision layers" onKeyDown={event=>navigateTabs(event,active,edgeLayers.length,setActive)}>{edgeLayers.map(([title], index) => <button type="button" role="tab" id={"edge-layer-"+index} aria-controls="edge-layer-panel" tabIndex={active === index ? 0 : -1} aria-selected={active === index} className={active === index ? "is-active" : ""} onClick={() => setActive(index)} key={title}><span>{String(index + 1).padStart(2,"0")}</span>{title}</button>)}</div><div className="edge-layer-result" role="tabpanel" id="edge-layer-panel" aria-labelledby={"edge-layer-"+active} tabIndex={0}><small>ACTIVE LAYER</small><h3>{edgeLayers[active][0]}</h3><p>{edgeLayers[active][1]}</p>{active === 2 && <div className="authority-stop"><span>AUTHORITY CHECK</span><strong>Human review required</strong><p>The system may prepare the decision. A person must authorize the exception.</p></div>}</div></div></section>
    <section className="qs015-editorial"><h2>Where Edge can help</h2><div className="qs015-editorial-grid"><div><h3>Customer enquiries</h3><p>Collect the relevant context, answer from approved information and qualify a request before routing it.</p><h3>Business workflows</h3><p>Prepare a proposed next step and expose the decision boundary for review.</p></div><div><h3>Responsible automation</h3><p>Authorized connections, resource access and consequential actions require verified configuration and explicit permission.</p><div className="qs015-related"><Link to="/intelligence">Intelligence →</Link><Link to="/integrations">Integrations →</Link><Link to="/demo/experience">Try a demonstration →</Link></div></div></div></section>
    <section className="detail-rule"><p className="eyebrow">THE EDGE RULE</p><h2>Observed facts are not derived intelligence. Intelligence is not authority. Authority is evaluated before action.</h2></section>
    <section className="detail-cta"><h2>Find the point where your operating path needs judgment.</h2><Link className="button" to="/assessment">Start the assessment</Link></section>
  </div>;
}

const commerceLoop = ["Demand", "Research", "Source", "Product", "Purchase", "Outcome", "Learning"];
const departments = [
  ["DRIVE", "Useful technology and equipment for the road."],
  ["HOME", "Considered products for everyday living."],
  ["PET", "Thoughtful essentials for companion animals."],
  ["TRAVEL", "Practical products for journeys and exploration."],
  ["WORK", "Tools and essentials for getting work done."],
] as const;

export function CommercePage() {
  const [active, setActive] = useState(0);
  useEffect(() => applySeo({
    title: "Quincestone Commerce — Discover the Quincestone Shop",
    description: "Explore Quincestone's DRIVE, HOME, PET, TRAVEL and WORK departments and enter the dedicated Quincestone Shop.",
    path: "/commerce",
  }), []);
  return <div className="detail-page detail-page--commerce">
    <section className="detail-hero">
      <p className="eyebrow">QUINCESTONE COMMERCE</p>
      <h1>A considered way to discover and shop.</h1>
      <p>Quincestone Shop brings together useful products across five focused departments. The corporate Commerce experience explains our approach; the dedicated Shop is where customers explore available products and published purchase options.</p>
      <div className="actions"><a className="button" href="https://shop.quincestone.com">Enter Quincestone Shop</a><Link className="text-link" to="/about">How Quincestone operates →</Link></div>
    </section>
    <section className="detail-instrument">
      <div className="detail-instrument__intro"><p className="eyebrow">ONE SHOP / FIVE DEPARTMENTS</p><h2>Focused departments. One coherent shopping experience.</h2><p>Each department serves a different customer need while sharing the same standards for product information, service and checkout.</p></div>
      <div className="belief-grid">{departments.map(([name, description], index) => <article key={name}><span>{String(index + 1).padStart(2, "0")}</span><h2>{name}</h2><p>{description}</p></article>)}</div>
    </section>
    <section className="detail-instrument">
      <div className="detail-instrument__intro"><p className="eyebrow">QUINCESTONE VERIFIED</p><h2>Confidence should be earned, not asserted.</h2><p>Verified product status is reserved for catalogue entries that satisfy Quincestone's documented evidence and publication requirements.</p></div>
      <div className="commerce-state"><span>PRODUCT PUBLICATION STANDARD</span><strong>Evidence before display</strong><p>Explore the Shop for currently available products and their details. We publish product claims only after the required evidence is reviewed; availability may change.</p></div>
    </section>
    <section className="detail-instrument">
      <div className="detail-instrument__intro"><p className="eyebrow">THE COMMERCE STANDARD</p><h2>From customer need to a considered purchase.</h2><p>Select a stage to understand how Quincestone approaches commerce.</p></div>
      <div className="commerce-loop" role="tablist" aria-label="Commerce process" onKeyDown={event=>navigateTabs(event,active,commerceLoop.length,setActive)}>{commerceLoop.map((stage,index)=><button type="button" role="tab" id={"commerce-stage-"+index} aria-controls="commerce-stage-panel" tabIndex={active===index?0:-1} aria-selected={active===index} className={active===index?"is-active":""} onClick={()=>setActive(index)} key={stage}><span>{String(index+1).padStart(2,"0")}</span><strong>{stage}</strong></button>)}</div>
      <div className="commerce-state" role="tabpanel" id="commerce-stage-panel" aria-labelledby={"commerce-stage-"+active} tabIndex={0}><span>ACTIVE STAGE</span><strong>{commerceLoop[active]}</strong><p>{["Customer needs and useful product opportunities guide discovery.","Product claims, alternatives and unknowns are examined.","Quality, reliability, economics and operating fit are considered.","Offers are presented with clear and accurate product information.","Transactions belong in the dedicated Quincestone Shop when checkout is available.","Service and order outcomes matter beyond the moment of payment.","Evidence from customer outcomes informs future improvements."][active]}</p></div>
    </section>
    <section className="qs015-editorial"><h2>Two ways to engage with commerce.</h2><div className="qs015-editorial-grid"><div><h3>Shop products</h3><p>Browse available fixed-price products in the dedicated Shop. Product, delivery and purchase details belong there.</p><a href="https://shop.quincestone.com">Visit Shop →</a></div><div><h3>Discuss a commercial requirement</h3><p>For sourcing, supplier relationships or negotiated scope, start a conversation about the requirement rather than an ordinary basket purchase.</p><Link to="/opportunities">Explore opportunities →</Link></div></div></section>
    <section className="detail-cta"><h2>Explore the full Quincestone product house.</h2><p>See the published catalogue, department information and available purchasing options in the dedicated Shop.</p><a className="button" href="https://shop.quincestone.com">Enter Quincestone Shop</a></section>
  </div>;
}

export function DealPage() {
  useEffect(() => applySeo({
    title: "Quincestone Deal — Commercial opportunities and negotiation",
    description: "A structured way to explore Quincestone commercial proposals, project terms and business opportunities.",
    path: "/deal",
  }), []);
  return <div className="detail-page detail-page--deal">
    <section className="detail-hero"><p className="eyebrow">QUINCESTONE DEALS</p><h1>Commercial conversations, clearly structured.</h1><p>Quincestone Deals is the intended negotiation layer for qualified project proposals, commercial opportunities, partnership discussions and agreed terms. It is designed to make scope, responsibilities, decisions and records easier to follow.</p><div className="actions"><Link className="button" to="/contact?topic=proposal">Discuss a commercial opportunity</Link><Link className="text-link" to="/business">Explore Business services →</Link></div></section>
    <section className="belief-grid"><article><span>01</span><h2>Proposals</h2><p>Define the intended work, deliverables, assumptions and commercial scope.</p></article><article><span>02</span><h2>Negotiation</h2><p>Keep questions, revisions and agreed changes connected to the proposal.</p></article><article><span>03</span><h2>Agreements</h2><p>Record accepted terms and approval evidence before work begins.</p></article><article><span>04</span><h2>Continuity</h2><p>Connect an agreed engagement to its authorized Business workspace and delivery process.</p></article></section>
    <section className="qs015-editorial"><h2>Start with a clear commercial brief</h2><div className="qs015-editorial-grid"><div><p>Describe the products, project or business requirement, the desired timing and the relevant delivery context. We can review the enquiry before proposing an agreed scope.</p></div><ul className="qs015-editorial-list"><li>Product sourcing and procurement enquiries</li><li>Technology project proposals</li><li>Supplier and business partnerships</li><li>Negotiated commercial terms, subject to agreement</li></ul></div><div className="qs015-related"><Link to="/opportunities">Opportunities →</Link><Link to="/contact">Contact →</Link></div></section>
    <section className="detail-rule"><p className="eyebrow">COMMERCIAL INTEGRITY</p><h2>Clear scope. Visible decisions. Agreed terms.</h2><p>The public Deal page is an introduction, not a representation that a payment, escrow or contract-signing service is live. Access to the dedicated Deal application will be published after its canonical domain and production readiness are verified.</p></section>
    <section className="detail-cta"><h2>Have a project or partnership in mind?</h2><Link className="button" to="/contact">Contact Quincestone</Link></section>
  </div>;
}

export function AboutPage() {
  useEffect(() => applySeo({ title: "About Quincestone — Why we exist and how we operate", description: "Quincestone builds business systems, governed intelligence and commerce experiences around real demand.", path: "/about" }), []);
  return <div className="detail-page detail-page--about">
    <section className="detail-hero"><p className="eyebrow">ABOUT QUINCESTONE</p><h1>Built for the distance between demand and outcome.</h1><p>Quincestone exists because interest alone does not create value. The systems between a person’s need and a useful outcome must understand, decide, act and learn with discipline.</p></section>
    <section className="belief-grid"><article><span>01</span><h2>Why we exist</h2><p>To make demand more useful: better understood, better qualified and connected to a practical next action.</p></article><article><span>02</span><h2>How we operate</h2><p>Discover before building. Establish authority before action. Record outcomes before claiming improvement.</p></article><article><span>03</span><h2>What we build</h2><p>Business systems, governed intelligence and commerce experiences that move real work forward.</p></article><article><span>04</span><h2>What we refuse to fake</h2><p>Customers, evidence, activity, certainty, integrations, product claims or intelligence that does not yet exist.</p></article></section>
    <section className="qs015-editorial"><h2>One company, different responsibilities.</h2><div className="qs015-editorial-grid"><div><p>Our mission is to make useful digital systems and commercial opportunities more accessible, with clear responsibility for what happens next.</p></div><ul className="qs015-editorial-list"><li>Business — digital engineering and operating services</li><li>Edge — governed customer intelligence</li><li>Shop — fixed-price commerce</li><li>Deals — structured commercial enquiries</li></ul></div><div className="qs015-related"><Link to="/platform">Platform →</Link><Link to="/security">Security →</Link><Link to="/research">Research →</Link></div></section>
    <section className="detail-rule"><p className="eyebrow">ONE QUINCESTONE</p><h2>Understand demand. Operate what happens next. Scale what works.</h2></section>
    <section className="detail-cta"><h2>Start with the outcome that needs to change.</h2><Link className="button" to="/assessment">Start with an assessment</Link></section>
  </div>;
}


export function OpportunitiesPage() {
  useEffect(()=>applySeo({title:"Quincestone Opportunities — Sourcing and partnerships",description:"Discuss a sourcing requirement, supplier relationship or commercial opportunity with Quincestone.",path:"/opportunities"}),[]);
  return <div className="detail-page detail-page--opportunities">
    <section className="detail-hero"><p className="eyebrow">QUINCESTONE OPPORTUNITIES</p><h1>Explore what is commercially possible.</h1><p>Bring a sourcing requirement, supplier opportunity or potential partnership into a clear conversation. We review the need, scope and practical next steps before making any commitment.</p><div className="actions"><Link className="button" to="/contact">Discuss an opportunity</Link><Link className="text-link" to="/deal">Explore Deals →</Link></div></section>
    <section className="qs015-editorial"><h2>Start with the opportunity</h2><div className="qs015-editorial-grid"><div><h3>Product and sourcing enquiries</h3><p>Tell us the category, use case, quantity and delivery context. Availability, supplier fit and commercial terms require review.</p><h3>Supplier relationships</h3><p>Describe your business, product capabilities and operating constraints. An enquiry is not approval to publish or purchase.</p></div><div><h3>Commercial partnerships</h3><p>Explore a practical business relationship, technology engagement or distribution proposal. Both parties must agree scope and responsibilities.</p><h3>What happens next</h3><ol><li>Describe the requirement.</li><li>Review fit and evidence.</li><li>Discuss a proposal, if appropriate.</li><li>Agree terms before any commitment.</li></ol></div></div></section>
    <section className="qs015-editorial"><h2>Choose the right conversation.</h2><div className="qs045-commercial-choices"><Link to="/contact?topic=sourcing"><strong>Discuss product sourcing →</strong><span>Category, quantity and delivery requirements.</span></Link><Link to="/contact?topic=partnership"><strong>Discuss a partnership →</strong><span>Capabilities, relationship and intended outcome.</span></Link></div></section><section className="detail-cta"><h2>Make the first conversation useful.</h2><Link className="button" to="/contact">Contact Quincestone</Link></section>
  </div>;
}
