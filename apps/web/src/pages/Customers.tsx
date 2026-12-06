import { useEffect } from "react";
import { ActionLink, CtaBand, PageHero, Reveal, SectionHead } from "../components/corporate";
import { destinations, shopDepartments } from "../lib/destinations";
import { applySeo } from "../seo";

const standard = [
  ["Sourced and sampled", "A product is researched, a supplier is selected and a physical sample is ordered and received before anything else happens."],
  ["Quality checked", "Quality, function and packaging must pass review. Media must be ours to use."],
  ["Economics and terms reviewed", "Price, shipping terms, returns and warranty are settled before publication, not improvised after a sale."],
  ["Authorized by a person", "Publication is a human decision recorded in the system. The database refuses to publish a product that has not passed the gate."],
] as const;

const journey = [
  ["Discover", "Browse five departments or search the published catalogue. Every listing comes from the authoritative catalogue, never from a placeholder."],
  ["Decide", "Compare what actually differs. Information that is not in the published record is shown as unavailable rather than guessed."],
  ["Pay securely", "Checkout runs on Stripe-hosted pages. Quincestone does not receive your full card details, and payment is confirmed server-side."],
  ["Follow up", "Your Quincestone Account holds orders, saved items, addresses, security settings and support in one place."],
] as const;

export function CustomersPage() {
  useEffect(() => applySeo({ title: "For customers | Shopping with Quincestone", description: "How shopping works at Quincestone: five departments, a strict publication standard, secure Stripe checkout, negotiated deals and one Quincestone Account.", path: "/customers" }), []);
  return <div className="cx-page">
    <PageHero eyebrow="For customers" title="Better things, chosen carefully." lede="Quincestone Shop is built for people who would rather buy fewer, better things. Products earn their place before they appear, prices are published, and everything after checkout lives in one Quincestone Account.">
      <ActionLink to={destinations.shop}>Visit the Shop</ActionLink>
      <ActionLink to={destinations.accountSignUp} variant="secondary">Create an account</ActionLink>
    </PageHero>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Discovery" title="Five departments. One standard.">
          <p>Each department serves a different part of life, and every product in it meets the same publication standard.</p>
        </SectionHead>
        <ul className="cx-departments cx-departments--wide">
          {shopDepartments.map((department, index) => <li key={department.slug}><Reveal delay={index * 40}><a href={`${destinations.shop}/${department.slug}`}><span className="cx-tile__index">{String(index + 1).padStart(2, "0")}</span><strong>{department.name}</strong><span>{department.description}</span><em aria-hidden="true">↗</em></a></Reveal></li>)}
        </ul>
      </div>
    </section>

    <section className="cx-section cx-paper" data-qs-theme="light">
      <div className="cx-container">
        <SectionHead eyebrow="How we choose" title="Products earn publication.">
          <p>The Shop shows only products that have passed evidence, economics, fulfilment and human authorization checks. If nothing qualifies, the Shop says so instead of filling the page.</p>
          <ActionLink to={destinations.shopHowWeChoose} variant="text">Read how we choose</ActionLink>
        </SectionHead>
        <ol className="cx-numbered cx-numbered--4">
          {standard.map(([title, text], index) => <li key={title}><Reveal delay={index * 40}><span className="cx-tile__index">{String(index + 1).padStart(2, "0")}</span><h3 className="cx-h4">{title}</h3><p>{text}</p></Reveal></li>)}
        </ol>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="The customer experience" title="From first look to after the delivery." />
        <ol className="cx-steps">
          {journey.map(([title, text], index) => <li key={title}><Reveal delay={index * 60}><span className="cx-label">Step {index + 1}</span><h3 className="cx-h3">{title}</h3><p>{text}</p></Reveal></li>)}
        </ol>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container cx-split">
        <Reveal><p className="cx-eyebrow">Deals</p><h2 className="cx-h2">When the price needs a conversation.</h2></Reveal>
        <Reveal delay={80}>
          <p className="cx-body">Some purchases do not fit a fixed price: volume orders, custom specifications or business terms. Quincestone Deals keeps every offer, counteroffer and agreed term in one record, so both sides always know what is current.</p>
          <p className="cx-note">Deals is an early release. Drafting is available today; persistent deal rooms, approvals, signatures and payments are not connected yet.</p>
          <div className="cx-actions"><ActionLink to={destinations.deals} variant="secondary">Open Quincestone Deals</ActionLink></div>
        </Reveal>
      </div>
    </section>

    <section className="cx-section">
      <div className="cx-container cx-split">
        <Reveal><p className="cx-eyebrow">Your Quincestone Account</p><h2 className="cx-h2">One account. Everything in one place.</h2></Reveal>
        <Reveal delay={80}>
          <ul className="cx-checklist">
            <li><a href={destinations.accountOrders}>Orders and order history</a></li>
            <li><a href={destinations.accountSaved}>Saved products</a></li>
            <li>Addresses, verified payment history and notification preferences</li>
            <li>Password and account security</li>
            <li><a href={destinations.accountSupport}>Support requests</a></li>
          </ul>
          <div className="cx-actions"><ActionLink to={destinations.accountSignIn}>Sign in</ActionLink><ActionLink to="/contact?reason=general" variant="text">Contact support</ActionLink></div>
        </Reveal>
      </div>
    </section>

    <CtaBand eyebrow="Ready when you are" title="Explore what has earned its place.">
      <ActionLink to={destinations.shop}>Visit the Shop</ActionLink>
      <ActionLink to="/trust" variant="secondary">How we protect you</ActionLink>
    </CtaBand>
  </div>;
}
