import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ActionLink, Arrow, CtaBand, PageHero, Reveal, SectionHead } from "../components/corporate";
import { contactEmail } from "../lib/destinations";
import { applySeo } from "../seo";

const measures = [
  ["Identity and access", [
    "Authentication runs on Supabase Auth, the single identity authority for every Quincestone product.",
    "Signing in establishes who you are. What you may read or change is decided server-side.",
    "Business workspace access requires a membership checked on the server. Operator authority is separate again and never inferred from a customer or workspace role.",
  ]],
  ["Data protection", [
    "Exposed product tables use row-level security, so authentication alone never grants access to a row.",
    "Browsers only ever receive publishable keys. Service-role keys, payment secrets and provider credentials stay in trusted server environments.",
    "Workspace data is scoped to its workspace. Browser-supplied workspace IDs and roles are treated as input, never as proof.",
  ]],
  ["Payments", [
    "Card details are entered on Stripe-hosted checkout and handled by Stripe. Quincestone does not store full card numbers.",
    "Stripe is the authority for payment state. Orders and paid onboarding unlock only after server-side confirmation, never because a browser returned from checkout.",
    "Prices, discounts and order state are validated on the server at checkout.",
  ]],
  ["Commerce integrity", [
    "A product can only be published after sourcing, sample, quality, media rights, economics, terms and a human decision pass the launch gate. The database enforces it.",
    "No fabricated reviews, ratings, stock levels, discounts or urgency.",
    "Supplier identities, private economics and internal evidence are kept behind the operating boundary.",
  ]],
  ["Governed intelligence", [
    "Edge interprets requests and recommends next steps. It cannot approve a consequential action.",
    "Human review decisions require authenticated workspace owner or admin authority and are recorded atomically with their trace.",
    "Public demonstrations use fictional content and cannot create real appointments, payments, messages or records.",
  ]],
  ["Responsible operations", [
    "Consequential actions are designed to be idempotent, policy-checked and recorded in an audit event ledger.",
    "We describe our systems with defined status language: implemented, deployed, verified, planned. A weaker state is never presented as a stronger one.",
    "Security changes are made least-privilege and reversible, and are verified against the deployed database.",
  ]],
] as const;

const notClaimed = ["SOC 2", "ISO 27001", "PCI DSS certification", "HIPAA", "GDPR certification", "Data-residency guarantees"];

export function TrustPage() {
  useEffect(() => applySeo({ title: "Trust and security | Quincestone", description: "How Quincestone protects identity, data, payments and commerce integrity today, what we do not claim, and how to report a security issue.", path: "/trust" }), []);
  return <div className="cx-page">
    <PageHero eyebrow="Trust and security" title="Trust is built at the boundary." lede="Security at Quincestone is an operating discipline, not a badge. This page describes measures that are implemented in our products today. Where something is planned or not held, we say so.">
      <ActionLink to="/security">Read the security policy</ActionLink>
      <ActionLink to="/privacy" variant="secondary">Privacy policy</ActionLink>
    </PageHero>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="What is in place" title="Six areas. Concrete measures." />
        <div className="cx-measures">
          {measures.map(([title, items], index) => <Reveal key={title} className="cx-measure" delay={(index % 3) * 60}>
            <span className="cx-tile__index">{String(index + 1).padStart(2, "0")}</span>
            <h3 className="cx-h3">{title}</h3>
            <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section cx-paper" data-qs-theme="light">
      <div className="cx-container cx-split">
        <Reveal><p className="cx-eyebrow">What we do not claim</p><h2 className="cx-h2">No borrowed credibility.</h2><p className="cx-body">Quincestone does not currently hold or claim the certifications below. Our infrastructure providers run their own compliance programmes; their certifications are theirs and do not transfer to Quincestone. No system is represented as risk-free.</p></Reveal>
        <Reveal delay={80}><ul className="cx-checklist cx-checklist--negative">{notClaimed.map((item) => <li key={item}>{item}</li>)}</ul></Reveal>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container cx-split">
        <Reveal><p className="cx-eyebrow">Report a security issue</p><h2 className="cx-h2">Tell us. We will take it seriously.</h2></Reveal>
        <Reveal delay={80}>
          <p className="cx-body">Email <a href={`mailto:${contactEmail}?subject=Security%20report`}>{contactEmail}</a> with enough non-sensitive detail for us to understand and reproduce the issue. Never send passwords, private keys, access tokens or card numbers by email.</p>
          <div className="cx-doclinks">
            {[["Security policy", "/security"], ["Privacy policy", "/privacy"], ["Terms of use", "/terms"], ["Cookie policy", "/cookies"]].map(([label, to]) => <Link key={to} to={to}>{label}<Arrow /></Link>)}
          </div>
        </Reveal>
      </div>
    </section>

    <CtaBand eyebrow="Questions about trust" title="Ask us anything about how Quincestone handles your data.">
      <ActionLink to="/contact?reason=legal-privacy">Contact privacy and legal</ActionLink>
    </CtaBand>
  </div>;
}
