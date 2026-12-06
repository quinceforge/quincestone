import { ButtonLink, CapabilityMark, Eyebrow, Heading, IconButton, SiteFooter, SiteHeader, SkipLink, Text, TextLink } from "../../engineering/packages/ui/src";
import { Illustrative, corporateFooter } from "./common";
import { Concept, ecoAccount, ecoBusiness, ecoDeals, ecoShop, foundation } from "./concept";

const idea = [
  { n: "01", word: "Intent", title: "Understand demand", body: "Read what people and businesses are trying to achieve before anything is built." },
  { n: "02", word: "Decision", title: "Build the experience", body: "Shape the product, the offer and the service around that intent." },
  { n: "03", word: "Action", title: "Operate the work", body: "Run the day-to-day with clear authority, policy and review." },
  { n: "04", word: "Outcome", title: "Learn from outcomes", body: "Measure what actually happened and feed it back into the next decision." },
];
const ecosystem = [
  { name: "Shop", art: ecoShop, alt: "three unbranded forms on a plinth", body: "Products chosen to a published standard, at one fixed price shown in full.", href: "https://shop.quincestone.com", cta: "Visit Shop" },
  { name: "Account", art: ecoAccount, alt: "one figure before a row of doorways, one of them open", body: "One identity for orders, saved items, addresses and the businesses you belong to.", href: "/account", cta: "Open Account" },
  { name: "Business OS", art: ecoBusiness, alt: "a floor plan of rooms, two in use, one marked", body: "Authorized workspaces for operating interactions, policies and workflows.", href: "/business", cta: "About Business OS" },
  { name: "Deals", art: ecoDeals, alt: "two lines meeting and continuing as one", body: "Negotiated commerce: terms, offers and agreements on one living record.", href: "/deal", cta: "About Deals" },
];
const principles = [
  { title: "A claim comes with its source.", body: "If we cannot show where a statement comes from, we do not publish it. No borrowed logos, counters or testimonials." },
  { title: "Edge recommends. People decide.", body: "Software can suggest and route. A named person with the authority to decide takes every consequential action." },
  { title: "One record for each real thing.", body: "A person, a business, a product or an agreement has exactly one record, and every Quincestone product reads from it." },
];

export default function Web() {
  return (
    <>
      <SkipLink />
      <Illustrative>Copy is proposal wording for review. Images are conceptual drawings, not photographs. No claims, customers or metrics are shown.</Illustrative>
      <SiteHeader app="corporate"
        nav={[{ label: "Platform", href: "/discover" }, { label: "Edge", href: "/edge" }, { label: "Business", href: "/business" }, { label: "Commerce", href: "/commerce" }, { label: "Deals", href: "/deal" }]}
        actions={<><IconButton icon="search" label="Search" /><TextLink href="/account" className="hide-sm">Sign in</TextLink><ButtonLink href="/account/create" size="compact" className="hide-sm">Create account</ButtonLink></>}
        drawerExtra={<><ButtonLink href="/account/create">Create account</ButtonLink><ButtonLink href="/account" variant="secondary">Sign in</ButtonLink></>} />
      <main id="main">
        <section className="ex-hero" aria-labelledby="hero">
          <div className="wrap">
            <Eyebrow>Quincestone</Eyebrow>
            <Heading id="hero" as="h1" variant="display" className="ex-hero__title">Intent into outcomes.</Heading>
            <div className="ex-hero__sub">
              <Text variant="lead">Quincestone connects what people need with the products, businesses and agreements that deliver it, and keeps one record of what happened.</Text>
              <div className="actions"><ButtonLink href="/discover" size="large" iconEnd="arrow-right">See how it works</ButtonLink><ButtonLink href="https://shop.quincestone.com" size="large" variant="secondary">Visit Shop</ButtonLink></div>
            </div>
          </div>
          <div className="wrap ex-hero__media">
            <Concept art={foundation} ratio="21:9" className="ex-hero__concept" label="courses of stone with one gold stone set on top, a ring rising behind"
              caption={<><span className="ex-num">Fig. 1</span> A foundation laid in courses. Conceptual drawing standing in for commissioned photography.</>} />
          </div>
        </section>

        <section className="section ex-idea" aria-labelledby="idea">
          <div className="wrap">
            <div className="ex-idea__head">
              <Eyebrow>How Quincestone works</Eyebrow>
              <Heading id="idea" variant="h2">One operating idea, carried through four disciplines.</Heading>
            </div>
            <ol className="ex-thread">{idea.map((s) => (
              <li key={s.n} className="ex-thread__step">
                <span className="ex-thread__node" aria-hidden="true" />
                <span className="ex-thread__n">{s.n}</span>
                <span className="ex-thread__word">{s.word}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}</ol>
            <TextLink href="/discover" className="ex-idea__more">Read the approach</TextLink>
          </div>
        </section>

        <section className="ex-statement" aria-labelledby="record">
          <div className="wrap ex-statement__grid">
            <Eyebrow>The record</Eyebrow>
            <p id="record" className="ex-statement__quote">Every interaction leaves one trustworthy record. That is what lets a person, a business and a decision be held to account.</p>
          </div>
        </section>

        <section className="section" aria-labelledby="eco">
          <div className="wrap">
            <div className="section-head"><Heading id="eco" variant="h2">The Quincestone ecosystem.</Heading><Text variant="ui" tone="secondary">Separate products. One identity, one record.</Text></div>
            <div className="ex-eco">{ecosystem.map((e) => (
              <article className="ex-eco__card" key={e.name}>
                <Concept art={e.art} ratio="4:3" label={e.alt} />
                <Heading as="h3" variant="h3">{e.name}</Heading>
                <p>{e.body}</p>
                <TextLink href={e.href}>{e.cta}</TextLink>
              </article>
            ))}</div>
          </div>
        </section>

        <section className="section" aria-labelledby="hold">
          <div className="wrap ex-hold">
            <div className="stack-4"><Eyebrow>What we hold to</Eyebrow><Heading id="hold" variant="h2">Standards before scale.</Heading></div>
            <ol className="ex-hold__list">{principles.map((p, i) => (
              <li key={p.title}><span className="ex-num">{String(i + 1).padStart(2, "0")}</span><h3>{p.title}</h3><p>{p.body}</p></li>
            ))}</ol>
          </div>
        </section>

        <section className="section" aria-labelledby="cap">
          <div className="wrap cx-cap">
            <div className="stack-4"><Eyebrow>Capabilities</Eyebrow><Heading id="cap" variant="h2">Core and Edge work underneath every product.</Heading></div>
            <div className="cx-cap__list">
              <div className="cx-cap__item"><CapabilityMark capability="Core" icon="layers" /><p>Governed intelligence and execution primitives with policy, idempotency and audit built in.</p></div>
              <div className="cx-cap__item"><CapabilityMark capability="Edge" icon="signal" /><p>Recommends and routes. It never takes a consequential action on its own authority.</p></div>
            </div>
          </div>
        </section>

        <section className="ex-close" aria-labelledby="close" data-qs-theme="dark">
          <div className="wrap ex-close__grid">
            <Heading id="close" variant="h2">Start with what you need today.</Heading>
            <div className="actions"><ButtonLink href="https://shop.quincestone.com" size="large">Visit Shop</ButtonLink><ButtonLink href="/account/create" size="large" variant="secondary">Create account</ButtonLink></div>
          </div>
        </section>
      </main>
      <SiteFooter {...corporateFooter} note="Quincestone. Proposal composition, not production." />
    </>
  );
}
