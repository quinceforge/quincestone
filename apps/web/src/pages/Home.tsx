import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ActionLink, Arrow, CtaBand, ProductWindow, Reveal, SectionHead, SmartLink } from "../components/corporate";
import { destinations, ecosystem } from "../lib/destinations";
import { applySeo } from "../seo";

const problems = [
  ["Customers", "Product claims are hard to verify, sellers are hard to trust and the experience after payment is often unclear.", "Quincestone Shop publishes a product only after it passes an evidence, economics and fulfilment gate, and payment is confirmed server-side."],
  ["Businesses", "The storefront, enquiries, approvals and delivery live in separate tools, chats and spreadsheets.", "Quincestone Business OS and Edge connect demand to governed work, with human review where authority is required."],
  ["Commercial deals", "Negotiations scatter across inboxes and memory, so nobody can say which offer or term is current.", "Quincestone Deals keeps every offer, change and decision in one commercial record."],
] as const;

const audiences = [
  ["For customers", "Discover considered products, buy at published prices and manage everything from one Quincestone Account.", "/customers", "How shopping works"],
  ["For businesses", "Build your digital foundation, run work in an authorized workspace and grow with governed operations.", "/business", "Work with Quincestone"],
  ["For partners", "Propose products, integrations or commercial partnerships through a reviewed, recorded pathway.", "/contact?reason=platform-integration", "Start a partnership"],
] as const;

const model = [
  ["01", "Product commerce", "Quincestone Shop sells products at published prices. Revenue comes from the sale of products that have earned publication."],
  ["02", "Business services", "Scoped engagements that build and improve digital foundations and operations. Scope and fees are agreed in writing before work begins."],
  ["03", "Platform products", "Business OS, Deals and Edge are developed as software products. Commercial terms are published as each product is ready for them."],
] as const;

const trust = [
  ["Payments confirmed at the source", "Card entry happens on Stripe-hosted checkout. A browser redirect is never treated as proof of payment."],
  ["Products earn publication", "No fabricated reviews, ratings, stock levels or urgency. Missing information stays missing."],
  ["Identity is not authority", "Signing in proves who you are. Business, workspace and operator access are checked separately on the server."],
  ["Human judgment where it matters", "Automation recommends and routes. Consequential decisions stop for an authorized person."],
] as const;

const phases = [
  ["Now", "Nigeria", "Build and prove the ecosystem with Nigerian customers and businesses: commerce, services and the operating platform underneath."],
  ["Next", "Africa", "Extend proven products to new markets once payments, fulfilment, legal and support requirements are verified for each one."],
  ["Long term", "International", "Operate one trusted commerce and business ecosystem for customers and companies wherever they are."],
] as const;

export function Home() {
  useEffect(() => applySeo({
    title: "Quincestone | Intent into outcomes",
    description: "Quincestone is a commerce-first technology company building Shop, Deals, Business OS and Account: one connected ecosystem for how people buy and how businesses sell and operate.",
    path: "/",
  }), []);
  const windows = ecosystem.filter((product) => product.image);

  return <div className="cx-page cx-home">
    <section className="cx-hero">
      <div className="cx-container cx-hero__inner">
        <div className="cx-hero__copy">
          <p className="cx-eyebrow cx-rise">Quincestone · Commerce and business infrastructure</p>
          <h1 className="cx-display cx-display--xl cx-rise" style={{ animationDelay: "60ms" }}>Intent<br /><span>into outcomes.</span></h1>
          <p className="cx-lede cx-rise" style={{ animationDelay: "120ms" }}>Quincestone is a commerce-first technology company. We build connected products for how people shop, how businesses sell and operate, and how commercial agreements get made. One ecosystem, one identity, one standard of trust.</p>
          <div className="cx-actions cx-rise" style={{ animationDelay: "180ms" }}>
            <ActionLink to="/ecosystem">Explore the ecosystem</ActionLink>
            <ActionLink to={destinations.shop} variant="secondary">Visit the Shop</ActionLink>
          </div>
        </div>
        <div className="cx-hero__visual" aria-label="Live Quincestone products">
          {windows.map((product, index) => product.image && <ProductWindow key={product.key} className={`cx-stack cx-stack--${index + 1}`} host={product.host} image={product.image} />)}
          <p className="cx-hero__caption">Screens from live Quincestone products</p>
        </div>
      </div>
      <nav className="cx-container cx-hero__hosts" aria-label="Quincestone products">
        {ecosystem.filter((product) => product.key !== "admin").map((product) => <SmartLink key={product.key} to={product.href}><strong>{product.short}</strong><span>{product.host}</span></SmartLink>)}
      </nav>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="The problem we solve" title="Commerce runs on trust. Too much of it is still improvised.">
          <p>People buy from sellers they cannot verify. Businesses run on disconnected tools. Agreements live in message threads. Quincestone exists to replace that improvisation with systems that are accountable by design.</p>
        </SectionHead>
        <div className="cx-problems">
          {problems.map(([who, problem, answer], index) => <Reveal key={who} className="cx-problem" delay={index * 60}>
            <p className="cx-label">{who}</p>
            <p className="cx-problem__pain">{problem}</p>
            <p className="cx-problem__answer"><span aria-hidden="true">→</span>{answer}</p>
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="The ecosystem" title="Independent products. One Quincestone.">
          <p>Each product owns one job and does it well. They share one identity, one backend and one set of security boundaries, so moving between them never means starting over.</p>
          <Link className="cx-link" to="/ecosystem">How the ecosystem fits together<Arrow /></Link>
        </SectionHead>
        <div className="cx-rows">
          {ecosystem.filter((product) => product.key !== "admin").map((product, index) => <Reveal key={product.key} delay={index * 40}>
            <SmartLink to={product.href} className="cx-row">
              <span className="cx-row__index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <span className="cx-row__name"><strong>{product.name}</strong><small>{product.host}</small></span>
              <span className="cx-row__role">{product.role}</span>
              <span className="cx-row__cta">{product.cta}<Arrow external={product.external} /></span>
            </SmartLink>
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Who it is for" title="Start from where you are." />
        <div className="cx-tiles cx-tiles--3">
          {audiences.map(([title, text, to, cta], index) => <Reveal key={title} className="cx-tile" delay={index * 60}>
            <h3 className="cx-h3">{title}</h3><p>{text}</p><ActionLink to={to} variant="text">{cta}</ActionLink>
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section cx-paper" data-qs-theme="light">
      <div className="cx-container">
        <SectionHead eyebrow="Business model" title="How Quincestone creates value.">
          <p>Quincestone earns from the value it delivers: products customers choose to buy, services businesses choose to engage and software that makes operations dependable.</p>
        </SectionHead>
        <div className="cx-tiles cx-tiles--3">
          {model.map(([number, title, text], index) => <Reveal key={title} className="cx-tile" delay={index * 60}>
            <span className="cx-tile__index">{number}</span><h3 className="cx-h3">{title}</h3><p>{text}</p>
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section cx-trustband">
      <div className="cx-container">
        <SectionHead eyebrow="Trust and security" title="Trust is enforced at the boundary, not claimed in the copy.">
          <p>Every statement below describes how Quincestone is built today. Certifications we do not hold are never implied.</p>
          <Link className="cx-link" to="/trust">Trust and security at Quincestone<Arrow /></Link>
        </SectionHead>
        <div className="cx-tiles cx-tiles--4">
          {trust.map(([title, text], index) => <Reveal key={title} className="cx-tile cx-tile--signal" delay={index * 50}><h3 className="cx-h4">{title}</h3><p>{text}</p></Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Where we are going" title="Built in Nigeria. Designed for international markets.">
          <p>Quincestone starts where it understands customers and businesses best, proves each product there, and expands only when the operating requirements of a new market are met.</p>
        </SectionHead>
        <ol className="cx-phases">
          {phases.map(([when, where, text], index) => <li key={where}><Reveal delay={index * 80}><span className="cx-label">{when}</span><h3 className="cx-h3">{where}</h3><p>{text}</p></Reveal></li>)}
        </ol>
      </div>
    </section>

    <CtaBand eyebrow="Start with Quincestone" title="One identity opens the whole ecosystem.">
      <ActionLink to={destinations.accountSignUp}>Create your account</ActionLink>
      <ActionLink to="/contact" variant="secondary">Talk to Quincestone</ActionLink>
    </CtaBand>
  </div>;
}
