import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

const model = [
  ["01", "Discover", "Find meaningful demand."],
  ["02", "Build", "Create the experience around it."],
  ["03", "Operate", "Move the work toward an outcome."],
  ["04", "Scale", "Learn from what actually works."],
] as const;

const outcomes = [
  ["01", "Capture more qualified demand", "Make the public journey clearer, collect the right context, and turn interest into a structured next step.", "/assessment", "Start an assessment"],
  ["02", "Move requests toward action", "Connect interaction, intelligence, policy, routing, and human judgment so work does not stop at the front door.", "/edge", "Explore Edge"],
  ["03", "Build a better commerce path", "Discover what people want, validate the opportunity, source carefully, transact clearly, and learn from outcomes.", "/commerce", "Explore Commerce"],
  ["04", "Create operating control", "Make important work visible, governed, reviewable, and easier to improve as the system learns.", "/operations", "See Operations"],
] as const;

const edgeStages = ["Demand", "Interaction", "Edge", "Understand", "Qualify", "Knowledge", "Policy", "Workflow", "Human decision", "Authorized action", "Outcome", "Trace", "Learning"];
const systemStages = ["Understand", "Qualify", "Apply policy", "Route"] as const;

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`qs-reveal ${className}`}>{children}</div>;
}

function LiveSystemModel() {
  const [request, setRequest] = useState("I need help deciding what happens next.");
  const [active, setActive] = useState(0);
  const explanations = [
    "Identify the stated need and preserve the customer’s own words as observed input.",
    "Collect only the context required to decide whether and how the request can move forward.",
    "Check the authority boundary. Consequential or ambiguous decisions stop for human review.",
    "Propose the next owned action and preserve the reason it was selected.",
  ];
  return <Reveal className="qs-hero-console">
    <div className="qs-console-top"><span>QUINCESTONE SYSTEM</span><span>ILLUSTRATIVE MODEL</span></div>
    <div className="qs-console-body">
      <label className="qs-live-input"><small>INCOMING INTERACTION</small><textarea rows={2} value={request} maxLength={140} onChange={(event) => setRequest(event.target.value)} aria-label="Incoming interaction" /></label>
      <div className="qs-live-stages" role="tablist" aria-label="System stages">{systemStages.map((stage, index) => <button type="button" role="tab" aria-selected={active === index} className={active === index ? "is-active" : ""} key={stage} onClick={() => setActive(index)}><span>{String(index + 1).padStart(2, "0")}</span>{stage}</button>)}</div>
      <div className="qs-live-result" role="tabpanel"><small>ACTIVE REASONING LAYER</small><strong>{systemStages[active]}</strong><p>{explanations[active]}</p>{active === 2 && <em>Human review required where authority is insufficient.</em>}</div>
      <div className="qs-console-footer"><span>DEMONSTRATION</span><span>NO LIVE CUSTOMER DATA</span><span>AUTHORITY-AWARE</span></div>
    </div>
  </Reveal>;
}

function OutcomeExplorer() {
  const [selected, setSelected] = useState(0);
  const outcome = outcomes[selected];
  return <section className="qs-outcome-explorer" aria-labelledby="outcome-explorer-title">
    <Reveal className="qs-outcome-intro"><div><p className="eyebrow">START WITH THE OUTCOME</p><h2 id="outcome-explorer-title">Start with what needs to change.</h2></div><p>You do not need to understand the whole Quincestone system first. Choose the outcome closest to your problem and see the operating path underneath.</p></Reveal>
    <Reveal className="qs-outcome-interface">
      <div className="qs-outcome-options" role="tablist" aria-label="Business outcomes">
        {outcomes.map(([number, title], index) => <button key={number} type="button" role="tab" aria-selected={selected === index} className={selected === index ? "is-active" : ""} onClick={() => setSelected(index)}><span>{number}</span><strong>{title}</strong><i aria-hidden="true">→</i></button>)}
      </div>
      <div className="qs-outcome-detail" role="tabpanel">
        <p className="eyebrow">SELECTED OUTCOME</p><h3>{outcome[1]}</h3><p>{outcome[2]}</p><Link className="button" to={outcome[3]}>{outcome[4]}</Link>
        <div className="qs-outcome-trace"><span>DEMAND</span><i aria-hidden="true">→</i><span>INTELLIGENCE</span><i aria-hidden="true">→</i><span>POLICY</span><i aria-hidden="true">→</i><span>ACTION</span><i aria-hidden="true">→</i><span>OUTCOME</span></div>
      </div>
    </Reveal>
  </section>;
}

function ShowMeExperience() {
  const [step, setStep] = useState(0);
  const frames = [
    ["01", "Interaction", "A customer asks for help. Quincestone captures the request and the context needed to understand it."],
    ["02", "Intelligence", "The system separates what was observed from what it derives, keeping interpretation traceable."],
    ["03", "Governance", "Knowledge and policy determine what can happen automatically and where authority must stop."],
    ["04", "Action", "A proposed next step is routed. Human review remains explicit when the decision is consequential."],
    ["05", "Outcome", "The result is recorded so the next cycle can improve from what actually happened."],
  ] as const;
  const frame = frames[step];
  return <section className="qs-show-me" aria-labelledby="show-me-title">
    <Reveal className="qs-show-me-heading"><div><p className="eyebrow">SHOW ME</p><h2 id="show-me-title">See the system move, not just the story.</h2></div><p>A compact product walkthrough of the Quincestone operating model. Every stage is illustrative until connected to a real workspace.</p></Reveal>
    <Reveal className="qs-show-me-console">
      <div className="qs-show-me-nav" aria-label="Demonstration stages">{frames.map(([number, title], index) => <button key={number} type="button" className={step === index ? "is-active" : ""} aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)}><span>{number}</span><strong>{title}</strong></button>)}</div>
      <div className="qs-show-me-stage"><div><p className="eyebrow">STAGE {frame[0]}</p><h3>{frame[1]}</h3><p>{frame[2]}</p></div><div className="qs-show-me-flow"><span>INPUT</span><i aria-hidden="true">→</i><strong>{frame[1].toUpperCase()}</strong><i aria-hidden="true">→</i><span>NEXT</span></div></div>
    </Reveal>
    <div className="actions"><Link className="button" to="/demo/experience">See it in action</Link></div>
  </section>;
}

export function Home() {
  return <div className="qs-signature qds-home">
    <div className="qds-opening"><section className="qs-hero">
      <div className="qs-hero-inner">
        <Reveal className="qs-hero-copy">
          <h1>A more intelligent world of commerce.</h1>
          <p className="qs-hero-lede">Discover more. Build better. Move forward with technology that brings commerce, people and businesses together.</p>
          <div className="actions"><Link className="button" to="/commerce">Explore Commerce</Link><Link className="button secondary" to="/business">Business services</Link></div>
        </Reveal>
        <div className="qds-atmosphere" aria-hidden="true"><svg viewBox="0 0 600 480" fill="none"><defs><linearGradient id="qds-mineral" x2="1" y2="1"><stop stopColor="var(--qs-light-canvas)"/><stop offset="1" stopColor="var(--qs-dark-border-strong)"/></linearGradient><linearGradient id="qds-glass" x2="1" y2="1"><stop stopColor="var(--qs-dark-accent)" stopOpacity=".65"/><stop offset="1" stopColor="var(--qs-dark-interactive)"/></linearGradient></defs><g className="qds-scene-depth"><path d="M320 85 490 145 490 380 320 320Z" fill="url(#qds-mineral)"/><path d="M490 145 550 110 550 345 490 380Z" fill="var(--qs-dark-border-strong)"/><path d="M320 85 380 50 550 110 490 145Z" fill="var(--qs-light-canvas)"/><path d="M90 260 310 155 420 215 200 320Z" fill="url(#qds-glass)"/><path d="M200 320 420 215 420 350 200 455Z" fill="var(--qs-dark-interactive)"/><path d="M90 260 200 320 200 455 90 395Z" fill="url(#qds-glass)"/></g></svg></div>
      </div>
      <div className="qs-hero-rule" aria-label="Quincestone operating model"><span>INTENT</span><span aria-hidden="true">→</span><span>DECISION</span><span aria-hidden="true">→</span><span>ACTION</span><span aria-hidden="true">→</span><span>OUTCOME</span></div>
    </section>

    <section className="qds-narrative" aria-label="Our perspective">
      <div><p>The world is increasingly connected. Commerce should be too.</p><p>Quincestone brings together commerce, digital experience and business infrastructure through one connected ecosystem, designed around clarity, trust and meaningful progress.</p><Link className="text-link" to="/platform">Get to know Quincestone →</Link></div>
    </section></div>

    <section className="qs-commerce" id="commerce">
      <Reveal className="qs-commerce-intro"><p className="eyebrow">QUINCESTONE COMMERCE</p><h2>Better products.<br />Better value.<br />Built around demand.</h2></Reveal>
      <Reveal className="qs-commerce-copy"><p>Commerce follows the same discipline. Discover demand, validate the opportunity, source carefully, transact clearly, learn from customers, and earn the right to build more control.</p><Link className="text-link" to="/commerce">Explore Quincestone Commerce →</Link></Reveal>
      <Reveal className="qs-commerce-rail"><div><span>01</span><strong>Discover</strong></div><div><span>02</span><strong>Validate</strong></div><div><span>03</span><strong>Source</strong></div><div><span>04</span><strong>Improve</strong></div><div><span>05</span><strong>Brand</strong></div></Reveal>
    </section>

    <section className="qs-model" id="system">
      <Reveal className="qs-section-intro"><p className="eyebrow">ONE OPERATING MODEL</p><h2>One company.<br />Connected capabilities.</h2><p>Shop serves customers. Edge elevates digital experiences. Business helps organizations build and operate. Deal structures commercial engagement. Account provides individual identity.</p></Reveal>
      <div className="qs-model-grid">{model.map(([number, title, text]) => <Reveal className="qs-model-step" key={number}><div><span>{number}</span><strong>{title}</strong><p>{text}</p></div></Reveal>)}</div>
    </section>

    <section className="qds-demo" aria-label="Illustrative system model"><LiveSystemModel /></section>
    <OutcomeExplorer />
    <ShowMeExperience />

    <section className="qs-business">
      <Reveal className="qs-business-copy"><p className="eyebrow">QUINCESTONE FOR BUSINESS</p><h2>Your website should do more than receive people.</h2><p>From a first website to a more capable operating system, Quincestone helps organizations establish their digital foundation, improve customer journeys and connect work to measurable outcomes.</p><Link className="button" to="/business">Explore Business services</Link></Reveal>
      <Reveal className="qs-business-map"><div className="qs-map-header"><span>FROM INTERACTION</span><span>TO OUTCOME</span></div><div className="qs-map-flow">{edgeStages.map((stage, index) => <div key={stage} className="qs-map-stage"><span>{String(index + 1).padStart(2, "0")}</span><strong>{stage}</strong>{index < edgeStages.length - 1 && <i aria-hidden="true">→</i>}</div>)}</div><div className="qs-map-foot">Every consequential boundary remains explicit.</div></Reveal>
    </section>

    <section className="qs-edge">
      <Reveal className="qs-edge-heading"><div><p className="eyebrow">QUINCESTONE EDGE</p><h2>Intelligence with<br />an authority boundary.</h2></div><p>Edge is not a chatbot. It is the governed layer between customer interaction and business operations.</p></Reveal>
      <Reveal className="qs-edge-ui"><div className="qs-edge-ui-head"><span>INTERACTION TRACE</span><span>STRUCTURED / GOVERNED</span></div><div className="qs-edge-ui-main"><div className="qs-edge-column"><small>OBSERVED FACTS</small><strong>Customer supplied information</strong><p>Kept separate from anything the system derives.</p></div><div className="qs-edge-column"><small>DERIVED INTELLIGENCE</small><strong>Intent + qualification</strong><p>Traceable interpretation with context.</p></div><div className="qs-edge-column"><small>POLICY</small><strong>What the business permits</strong><p>Authority is evaluated before action.</p></div><div className="qs-edge-column"><small>NEXT</small><strong>Proposed action</strong><p>Human review when required.</p></div></div><div className="qs-edge-ui-foot"><span>TRACE</span><span>KNOWLEDGE</span><span>POLICY</span><span>REVIEW</span><span>OUTCOME</span></div></Reveal>
      <div className="actions"><Link className="button light" to="/edge">Explore Edge</Link><Link className="text-link light-link" to="/demo/experience">See it in action →</Link></div>
    </section>

    <section className="qs-human">
      <Reveal><p className="eyebrow">HUMAN JUDGMENT</p><h2>Automation should know<br /><em>when to stop.</em></h2></Reveal>
      <Reveal className="qs-human-side"><p>Consequential, ambiguous, sensitive, or policy-bound work can stop at a human review boundary. The system preserves the reasoning, the decision, and the resulting outcome.</p><Link className="text-link" to="/escalations">See human review →</Link></Reveal>
    </section>

    <section className="qs-final">
      <Reveal><p className="eyebrow">START WITH QUINCESTONE</p><h2>Begin with one identity.</h2><p>Explore the company, discover the Shop, understand Edge or start a conversation about your business.</p><div className="actions"><Link className="button" to="/commerce">Explore the Shop</Link><Link className="button secondary" to="/contact">Contact Quincestone</Link></div></Reveal>
    </section>
  </div>;
}
