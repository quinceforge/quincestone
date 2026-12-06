import { ButtonLink, DepartmentNav, Eyebrow, Heading, Icon, IconButton, MediaFrame, ProductCard, SearchField, SiteFooter, SiteHeader, SkipLink, Status, Text, TextLink, type Department } from "../../engineering/packages/ui/src";
import { Illustrative } from "./common";

/** Presentation departments over the existing collection constraint. Work and Tech have no collection yet (PLANNED). */
export const departments: Department[] = [
  { slug: "drive", label: "Drive", icon: "drive", aisles: ["In-car displays", "Diagnostics", "Organisation"], href: "/drive", available: true },
  { slug: "living", label: "Living", icon: "living", aisles: ["Home and outdoor", "Pet"], href: "/living", available: true },
  { slug: "travel", label: "Travel", icon: "travel", aisles: ["Carry", "Comfort", "Power"], href: "/travel", available: true },
  { slug: "work", label: "Work", icon: "work", aisles: ["Desk", "Carry"], href: "/work", available: false },
  { slug: "tech", label: "Tech", icon: "tech", aisles: ["Power", "Audio"], href: "/tech", available: false },
];

const tiles = ["A", "B", "C", "D"].map((k) => ({ id: k, name: `Placeholder product ${k}`, purpose: "One line on what it is for.", label: `Product image ${k}` }));

export default function Shop() {
  return (
    <>
      <SkipLink />
      <Illustrative>Placeholder products. No Quincestone product is published yet, so no names, prices, stock or reviews are shown.</Illustrative>
      <SiteHeader app="shop" nav={[{ label: "Shop all", href: "/products" }, { label: "Our standard", href: "/standard" }, { label: "Help", href: "/support" }]}
        actions={<><SearchField label="Search products" className="sx-header-search" /><IconButton icon="user" label="Account" className="hide-xs" /><IconButton icon="bag" label="Bag, 0 items" /></>}
        sub={<DepartmentNav departments={departments} current="drive" />}
        drawerExtra={<ButtonLink href="/account" variant="secondary" icon="user">Account</ButtonLink>} />
      <main id="main">
        <div className="wrap">
          <section className="sx-hero" aria-labelledby="hero">
            <div className="sx-hero__text">
              <Eyebrow>Drive</Eyebrow>
              <Heading id="hero" as="h1" variant="h1">Better time on the road.</Heading>
              <Text variant="lead">Every product passes sample, quality and returns checks before it is listed. Prices are fixed and shown in full.</Text>
              <div className="actions"><ButtonLink href="/drive" size="large">Shop Drive</ButtonLink></div>
            </div>
            <MediaFrame ratio="3:2" tone="stone" label="Department photography slot" />
          </section>
        </div>

        <section className="section" aria-labelledby="dept">
          <div className="wrap">
            <div className="section-head"><Heading id="dept" variant="h2">Departments</Heading></div>
            <div className="sx-depts">{departments.map((d) => d.available ? (
              <a key={d.slug} className="sx-dept" href={d.href}>
                <MediaFrame ratio="1:1" tone="mineral" />
                <span className="sx-dept__name">{d.label}<Icon name={d.icon} size={20} decorative /></span>
                <p className="sx-dept__aisles">{d.aisles.join(", ")}</p>
              </a>
            ) : (
              <div key={d.slug} className="sx-dept is-arriving">
                <MediaFrame ratio="1:1" tone="stone" />
                <span className="sx-dept__name">{d.label}<Status tone="neutral" subtle>Arriving</Status></span>
                <p className="sx-dept__aisles">Listed when products meet the standard.</p>
              </div>
            ))}</div>
          </div>
        </section>

        <section className="section" aria-labelledby="new">
          <div className="wrap">
            <div className="section-head"><Heading id="new" variant="h2">New in Drive</Heading><TextLink href="/drive">View all</TextLink></div>
            <div className="sx-products">{tiles.map((t) => <ProductCard key={t.id} href="#" name={t.name} purpose={t.purpose} mediaLabel={t.label} />)}</div>
          </div>
        </section>

        <section className="section" aria-labelledby="std">
          <div className="wrap sx-standard">
            <div className="stack-4"><Eyebrow>The Quincestone standard</Eyebrow><Heading id="std" variant="h2">Checked before it is listed.</Heading></div>
            <div className="sx-standard__list">
              <div><h3>Exact item verified</h3><p>The product you receive is the one that was sampled and tested.</p></div>
              <div><h3>Tested in use</h3><p>Quality, function and packaging are reviewed before approval.</p></div>
              <div><h3>Clear returns</h3><p>Shipping, returns and warranty terms are approved and published.</p></div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter app="shop"
        groups={[
          { title: "Shop", links: departments.filter((d) => d.available).map((d) => ({ label: d.label, href: d.href })) },
          { title: "Help", links: [{ label: "Orders", href: "/orders" }, { label: "Shipping", href: "/shipping" }, { label: "Returns", href: "/returns" }] },
          { title: "Account", links: [{ label: "Sign in", href: "/account" }, { label: "Saved", href: "/saved" }] },
        ]}
        legal={[{ label: "Privacy", href: "/privacy" }, { label: "Terms of sale", href: "/terms" }, { label: "Cookies", href: "/cookies" }]}
        note="Quincestone Shop. Proposal composition, not production." />
    </>
  );
}
