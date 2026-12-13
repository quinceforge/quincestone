import { useEffect, useMemo, useState } from "react";
import { ActionLink, CtaBand, PageHero, Reveal, SectionHead } from "../components/corporate";
import { destinations } from "../lib/destinations";
import { applySeo } from "../seo";

type Scenario = {
  label: string;
  request: string;
  fields: Record<string, string>;
  review: boolean;
};

const scenarios: Scenario[] = [
  { label: "Damaged delivery", request: "My delivery arrived damaged and I need a replacement before Friday.", review: false, fields: {
    Interaction: "Customer requests a replacement for a damaged delivery.",
    Understand: "Intent: replacement request · urgency: time-sensitive.",
    Qualify: "Order identified · delivery condition reported · deadline supplied.",
    Knowledge: "Order and fulfilment guidance would be consulted from approved sources.",
    Policy: "Replacement eligibility must be checked against the business policy.",
    Authority: "Illustrative standard action permitted when eligibility is confirmed.",
    Action: "Prepare a replacement request and route it to fulfilment.",
    Outcome: "Proposed outcome: replacement initiated with a visible trace.",
  }},
  { label: "Service enquiry", request: "Can your team help us route urgent service enquiries after hours?", review: false, fields: {
    Interaction: "Business asks about an after-hours operating path.",
    Understand: "Intent: service design · urgency: operational.",
    Qualify: "Coverage, request types, current tools and escalation thresholds are missing.",
    Knowledge: "Approved service scope and operating hours would ground the answer.",
    Policy: "Urgent categories and eligible responders must be defined.",
    Authority: "Discovery may proceed; operational changes require an owner.",
    Action: "Route to an assessment focused on qualification and escalation.",
    Outcome: "Proposed outcome: a governed after-hours workflow brief.",
  }},
  { label: "High-value exception", request: "Approve a non-standard refund for a high-value order.", review: true, fields: {
    Interaction: "A non-standard financial exception is requested.",
    Understand: "Intent: refund exception · consequence: high.",
    Qualify: "Order context is present; exception rationale needs verification.",
    Knowledge: "Approved refund guidance informs, but does not decide, the exception.",
    Policy: "The request falls outside the standard refund boundary.",
    Authority: "Authority insufficient — human review required.",
    Action: "Prepare the evidence and route it to an authorized reviewer.",
    Outcome: "Pending human decision. No transaction is represented or executed.",
  }},
];

const opportunities = [
  ["Business services", "Engage Quincestone to build or modernize your website, customer journeys, launch plan or operations.", "/assessment", "Request an assessment"],
  ["Business OS workspace", "Run an active engagement in your own authorized workspace: projects, requests and delivery in one place.", destinations.business, "Open Business OS"],
  ["Supply and partner", "Propose products for Quincestone Shop, integrate a platform, or negotiate commercial terms through Quincestone Deals.", "/contact?reason=platform-integration", "Propose a partnership"],
] as const;

const services = [
  ["Digital Foundation & Engineering", "Corporate and startup websites, e-commerce experiences, school and church websites, organization portals and tailored business platforms.", "Available by scoped engagement"],
  ["Experience & Conversion Modernization", "Audit and restructure existing websites, improve customer journeys, accessibility, mobile usability, performance and conversion paths.", "Available by scoped engagement"],
  ["Digital Identity & Presence Infrastructure", "Establish business websites and profiles, configure eligible map and discovery listings, improve technical SEO and maintain consistent online information.", "Available; listings depend on provider eligibility"],
  ["Business Launch & Revenue Architecture", "Structure business models, revenue streams, pricing, payment flows, platform requirements and practical launch operations.", "Available by scoped engagement"],
  ["Digital Operations Stewardship", "Plan and implement customer workflows, operational dashboards, automation, reporting and governed Quincestone Edge experiences.", "Scoped case by case; some integrations are partner-dependent"],
] as const;

const onboarding = [
  ["Assessment", "Describe your business and journey. A person reviews it; there is no automated verdict."],
  ["Scope and agreement", "We agree scope, responsibilities and any fees in writing before work begins."],
  ["Workspace", "Your team receives an authorized Business OS workspace with membership checked on the server."],
  ["Build and operate", "We deliver the agreed work, with human review at every consequential boundary."],
  ["Measure and improve", "Outcomes are recorded, so the next improvement is based on evidence."],
] as const;

const value = [
  ["One identity", "Your team signs in with Quincestone Account. Workspace access is granted separately and checked on the server."],
  ["Governed operations", "Edge understands and routes requests; policy and people decide what happens."],
  ["Commerce built in", "Fixed-price selling through Shop and negotiated terms through Deals share one backend."],
  ["Evidence by default", "Decisions, actions and outcomes leave a trace you can inspect."],
] as const;

const stages = ["Interaction", "Understand", "Qualify", "Knowledge", "Policy", "Authority", "Action", "Outcome"] as const;

export function BusinessPage() {
  useEffect(() => applySeo({
    title: "For businesses | Quincestone",
    description: "Business services, onboarding and the Business OS workspace: how organizations build, sell and operate with Quincestone.",
    path: "/business",
  }), []);
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [request, setRequest] = useState(scenarios[0].request);
  const [stageIndex, setStageIndex] = useState(0);
  const scenario = scenarios[scenarioIndex];
  const custom = request.trim() !== scenario.request;
  const visibleValue = useMemo(() => custom
    ? {
      Interaction: request.trim() || "Enter a request to begin.",
      Understand: "Intent and context would be structured from the supplied request.",
      Qualify: "Missing facts would be requested before a consequential decision.",
      Knowledge: "Only approved business knowledge would be used.",
      Policy: "Applicable policy would define what may proceed.",
      Authority: "Authority would be evaluated before any action.",
      Action: "A next action would be proposed, not silently executed.",
      Outcome: "The result would be recorded after a real system is connected.",
    }[stages[stageIndex]]
    : scenario.fields[stages[stageIndex]], [custom, request, scenario, stageIndex]);

  function selectScenario(index: number) {
    setScenarioIndex(index);
    setRequest(scenarios[index].request);
    setStageIndex(0);
  }

  return <div className="cx-page business-page">
    <PageHero eyebrow="For businesses" title="Build, sell and operate with Quincestone." lede="Whether you are launching your first website or running an established organization, Quincestone helps you build the digital foundation, run the work in an authorized workspace and grow on infrastructure designed for trust.">
      <ActionLink to="/assessment">Request a business assessment</ActionLink>
      <ActionLink to={destinations.business} variant="secondary">Open Business OS</ActionLink>
    </PageHero>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Opportunities" title="Three ways to work with Quincestone." />
        <div className="cx-tiles cx-tiles--3">
          {opportunities.map(([title, text, to, cta], index) => <Reveal key={title} className="cx-tile" delay={index * 60}><h3 className="cx-h3">{title}</h3><p>{text}</p><ActionLink to={to} variant="text">{cta}</ActionLink></Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section cx-paper" data-qs-theme="light">
      <div className="cx-container">
        <SectionHead eyebrow="Quincestone business services" title="Build the digital foundation. Improve how the business operates.">
          <p>Every engagement is scoped against your actual needs, existing systems and our delivery capacity before any commitment is made.</p>
        </SectionHead>
        <ol className="cx-services" aria-label="Quincestone Business service lines">
          {services.map(([title, text, availability], index) => <li key={title}><Reveal delay={index * 40}><span className="cx-tile__index">{String(index + 1).padStart(2, "0")}</span><h3 className="cx-h4">{title}</h3><p>{text}</p><span className="cx-label">{availability}</span></Reveal></li>)}
        </ol>
        <p className="cx-note">Third-party listings, map visibility, search positions, verification and commercial outcomes remain subject to provider rules and measurable evidence. They are never guaranteed.</p>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Onboarding" title="From first conversation to a working system.">
          <p>Nothing starts without an agreed scope, and nothing consequential happens without the right authority.</p>
        </SectionHead>
        <ol className="cx-steps cx-steps--5">
          {onboarding.map(([title, text], index) => <li key={title}><Reveal delay={index * 50}><span className="cx-label">Step {index + 1}</span><h3 className="cx-h4">{title}</h3><p>{text}</p></Reveal></li>)}
        </ol>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Platform value" title="Why build on Quincestone.">
          <p>The same infrastructure that runs Quincestone's own commerce is available to the businesses we work with.</p>
        </SectionHead>
        <div className="cx-tiles cx-tiles--4">
          {value.map(([title, text], index) => <Reveal key={title} className="cx-tile cx-tile--signal" delay={index * 50}><h3 className="cx-h4">{title}</h3><p>{text}</p></Reveal>)}
        </div>
      </div>
    </section>

    <div className="cx-container cx-demo-wrap">
    <section className="business-demo" aria-labelledby="business-demo-title">
      <header><div><p className="eyebrow">SYSTEM IN MOTION</p><h2 id="business-demo-title">A request enters. Something happens next.</h2></div><p className="business-demo__truth">Interactive demonstration. No live customer activity is represented.</p></header>
      <div className="business-demo__presets" aria-label="Example requests">{scenarios.map((item, index) => <button type="button" className={scenarioIndex === index && !custom ? "is-active" : ""} onClick={() => selectScenario(index)} key={item.label}>{item.label}</button>)}</div>
      <div className="business-demo__surface">
        <label className="business-demo__input"><span>INCOMING INTERACTION</span><textarea rows={3} value={request} maxLength={260} onChange={(event) => setRequest(event.target.value)} /></label>
        <div className="business-demo__rail" role="tablist" aria-label="Operating stages">{stages.map((stage, index) => <button type="button" role="tab" aria-selected={stageIndex === index} className={stageIndex === index ? "is-active" : ""} onClick={() => setStageIndex(index)} key={stage}><span>{String(index + 1).padStart(2, "0")}</span><strong>{stage}</strong></button>)}</div>
        <div className="business-demo__state" role="tabpanel" aria-live="polite"><div><span>VISIBLE SYSTEM STATE</span><strong>{stages[stageIndex]}</strong></div><p>{visibleValue}</p>{stages[stageIndex] === "Authority" && scenario.review && !custom && <aside><span>AUTHORITY BOUNDARY</span><strong>Human review required</strong><p>The demonstration stops here. It does not execute the exception.</p></aside>}</div>
        <div className="business-demo__legend"><span>TRACEABLE</span><span>AUTHORITY-AWARE</span><span>DEMONSTRATION</span><span>NO LIVE CUSTOMER DATA</span></div>
      </div>
    </section>
    </div>

    <CtaBand eyebrow="Start with the gap" title="Find where value is being lost.">
      <ActionLink to="/assessment">Start with an assessment</ActionLink>
      <ActionLink to="/contact?reason=discuss-implementation" variant="secondary">Talk to us</ActionLink>
    </CtaBand>
  </div>;
}
