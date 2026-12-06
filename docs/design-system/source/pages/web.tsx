import { ButtonLink, CapabilityMark, Eyebrow, Heading, IconButton, MediaFrame, SiteFooter, SiteHeader, SkipLink, Text, TextLink } from "../../engineering/packages/ui/src";
import { Illustrative, corporateFooter } from "./common";

const idea = [
  { n: "01", word: "Intent", title: "Understand demand", body: "Read what people and businesses are trying to achieve before anything is built." },
  { n: "02", word: "Decision", title: "Build the experience", body: "Shape the product, the offer and the service around that intent." },
  { n: "03", word: "Action", title: "Operate the work", body: "Run the day-to-day with clear authority, policy and review." },
  { n: "04", word: "Outcome", title: "Learn from outcomes", body: "Measure what actually happened and feed it back into the next decision." },
];
const ecosystem = [
  { name: "Shop", body: "Products chosen to a published standard, at a fixed price.", href: "https://shop.quincestone.com", cta: "Visit Shop" },
  { name: "Account", body: "One identity for orders, saved items, addresses and the businesses you belong to.", href: "/account", cta: "Open Account" },
  { name: "Business OS", body: "Authorized workspaces for operating interactions, policies and workflows.", href: "/business", cta: "About Business OS" },
  { name: "Deals", body: "Negotiated commerce: terms, offers and agreements with a full record.", href: "/deal", cta: "About Deals" },
];

export default function Web() {
  return (
    <>
      <SkipLink />
      <Illustrative>Copy is proposal wording for review. No claims, customers or metrics are shown.</Illustrative>
      <SiteHeader app="corporate"
        nav={[{ label: "Platform", href: "/discover" }, { label: "Edge", href: "/edge" }, { label: "Business", href: "/business" }, { label: "Commerce", href: "/commerce" }, { label: "Deals", href: "/deal" }]}
        actions={<><IconButton icon="search" label="Search" /><TextLink href="/account" className="hide-sm">Sign in</TextLink><ButtonLink href="/account/create" size="compact" className="hide-sm">Create account</ButtonLink></>}
        drawerExtra={<><ButtonLink href="/account/create">Create account</ButtonLink><ButtonLink href="/account" variant="secondary">Sign in</ButtonLink></>} />
      <main id="main">
        <section className="cx-hero">
          <div className="wrap grid12">
            <div className="cx-hero__text">
              <Eyebrow>Quincestone</Eyebrow>
              <Heading as="h1" variant="display">Intent into outcomes.</Heading>
              <Text variant="lead">Quincestone connects what people need with the products, businesses and agreements that deliver it, and keeps a record of what happened.</Text>
              <div className="actions"><ButtonLink href="/discover" size="large" iconEnd="arrow-right">See how it works</ButtonLink><ButtonLink href="https://shop.quincestone.com" size="large" variant="secondary">Visit Shop</ButtonLink></div>
            </div>
            <div className="cx-hero__media"><MediaFrame ratio="3:2" tone="forest" label="Brand photography slot" /></div>
          </div>
        </section>

        <section className="section" aria-labelledby="idea">
          <div className="wrap">
            <div className="section-head"><Heading id="idea" variant="h2">One operating idea, four disciplines.</Heading><TextLink href="/discover">Read the approach</TextLink></div>
            <div className="cx-idea">{idea.map((s) => (
              <div key={s.n}><div className="rule-label"><span>{s.n}</span><span>{s.word}</span></div><h3>{s.title}</h3><p>{s.body}</p></div>
            ))}</div>
          </div>
        </section>

        <section className="section" aria-labelledby="eco">
          <div className="wrap">
            <div className="section-head"><Heading id="eco" variant="h2">The Quincestone ecosystem.</Heading><Text variant="ui" tone="secondary">Separate products. One identity, one record.</Text></div>
            <div className="cx-eco">{ecosystem.map((e) => (
              <div className="cx-eco__row" key={e.name}><Heading as="h3" variant="h3">{e.name}</Heading><p>{e.body}</p><TextLink href={e.href}>{e.cta}</TextLink></div>
            ))}</div>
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
      </main>
      <SiteFooter {...corporateFooter} note="Quincestone. Proposal composition, not production." />
    </>
  );
}
