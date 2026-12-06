import { ButtonLink, DepartmentNav, Eyebrow, Heading, Icon, IconButton, ProductCard, SearchField, SiteFooter, SiteHeader, SkipLink, Status, Text, TextLink, type Department } from "../../engineering/packages/ui/src";
import { Illustrative } from "./common";
import { Concept, deptArt, stillLife } from "./concept";

/** Presentation departments over the existing collection constraint. Work and Tech have no collection yet (PLANNED). */
export const departments: Department[] = [
  { slug: "drive", label: "Drive", icon: "drive", aisles: ["In-car displays", "Diagnostics", "Organisation"], href: "/drive", available: true },
  { slug: "living", label: "Living", icon: "living", aisles: ["Home and outdoor", "Pet"], href: "/living", available: true },
  { slug: "travel", label: "Travel", icon: "travel", aisles: ["Carry", "Comfort", "Power"], href: "/travel", available: true },
  { slug: "work", label: "Work", icon: "work", aisles: ["Desk", "Carry"], href: "/work", available: false },
  { slug: "tech", label: "Tech", icon: "tech", aisles: ["Power", "Audio"], href: "/tech", available: false },
];
const deptAlt: Record<string, string> = {
  drive: "a road running to the horizon", living: "an arched window with a plant", travel: "a low sun over water and a flight path",
  work: "a desk with a lamp", tech: "a handheld device under signal arcs",
};

/**
 * The launch rule as implemented in the catalogue database: private.commerce_product_launch_ready
 * (supabase/migrations/20260907235910_strengthen_product_launch_media_content_gates.sql). Every check must pass.
 */
const chapters = [
  { n: "01", title: "Sourced", body: "We know exactly what we are buying and who makes it.", checks: ["Sourcing verified", "Exact SKU verified"] },
  { n: "02", title: "Sampled and tested", body: "A physical sample is reviewed before anything is approved.", checks: ["Sample approved", "Quality passed", "Function passed", "Packaging passed"] },
  { n: "03", title: "Terms approved", body: "The price and the promises around it are settled first.", checks: ["Economics approved", "Price approved", "Shipping terms approved", "Returns and warranty approved", "An active variant with a fixed price"] },
  { n: "04", title: "Shown truthfully", body: "Images and words describe the item you will receive.", checks: ["Media verified, with rights and permission to publish", "Content approved, with a headline and description"] },
  { n: "05", title: "Decided", body: "A final decision marks it ready. Until then it is not listed.", checks: ["Final decision: ready"] },
];
const checkCount = chapters.reduce((n, c) => n + c.checks.length, 0);

const tiles = ["A", "B", "C", "D"].map((k) => ({ id: k, name: `Placeholder product ${k}`, purpose: "One line on what it is for.", label: `Product image ${k}` }));

export default function Shop() {
  return (
    <>
      <SkipLink />
      <Illustrative>Placeholder products and conceptual drawings. No Quincestone product is published yet, so no names, prices, stock or reviews are shown.</Illustrative>
      <SiteHeader app="shop" nav={[{ label: "Shop all", href: "/products" }, { label: "Our standard", href: "/standard" }, { label: "Help", href: "/support" }]}
        actions={<><SearchField label="Search products" className="sx-header-search" /><IconButton icon="user" label="Account" className="hide-xs" /><IconButton icon="bag" label="Bag, 0 items" /></>}
        sub={<DepartmentNav departments={departments} current="drive" />}
        drawerExtra={<ButtonLink href="/account" variant="secondary" icon="user">Account</ButtonLink>} />
      <main id="main">
        <div className="wrap">
          <section className="sx-hero" aria-labelledby="hero">
            <div className="sx-hero__text">
              <Eyebrow>Quincestone Shop</Eyebrow>
              <Heading id="hero" as="h1" variant="display">Fewer things, checked properly.</Heading>
              <Text variant="lead">Every product passes {checkCount} launch checks before it is listed. One fixed price, shown in full.</Text>
              <div className="actions"><ButtonLink href="/products" size="large">Shop all</ButtonLink><ButtonLink href="/standard" size="large" variant="secondary">Our standard</ButtonLink></div>
            </div>
            <Concept art={stillLife} ratio="4:5" className="sx-hero__concept" label="three unbranded forms on a plinth: a tall vessel, a box and a low bowl"
              caption="Conceptual still life. Not a Quincestone product." />
          </section>
        </div>

        <section className="section" aria-labelledby="dept">
          <div className="wrap">
            <div className="section-head"><Heading id="dept" variant="h2">Departments</Heading><Text variant="ui" tone="secondary">Opened one at a time, as products meet the standard.</Text></div>
            <div className="sx-depts">{departments.map((d) => d.available ? (
              <a key={d.slug} className="sx-dept" href={d.href}>
                <Concept art={deptArt[d.slug]} ratio="1:1" label={deptAlt[d.slug]} />
                <span className="sx-dept__name">{d.label}<Icon name={d.icon} size={20} decorative /></span>
                <p className="sx-dept__aisles">{d.aisles.join(", ")}</p>
              </a>
            ) : (
              <div key={d.slug} className="sx-dept is-arriving">
                <Concept art={deptArt[d.slug]} ratio="1:1" label={deptAlt[d.slug]} className="is-muted" />
                <span className="sx-dept__name">{d.label}<Status tone="neutral" subtle>Arriving</Status></span>
                <p className="sx-dept__aisles">Listed when products meet the standard.</p>
              </div>
            ))}</div>
          </div>
        </section>

        <section className="section sx-story" aria-labelledby="std">
          <div className="wrap">
            <div className="sx-story__head">
              <Eyebrow>The Quincestone standard</Eyebrow>
              <Heading id="std" variant="h2">From sample to shelf.</Heading>
              <Text variant="body-lg" tone="secondary">A product is listed only when every one of these {checkCount} checks has passed. If one fails, it waits.</Text>
            </div>
            <ol className="sx-chapters">{chapters.map((c) => (
              <li key={c.n} className="sx-chapter">
                <span className="sx-chapter__n">{c.n}</span>
                <h3>{c.title}</h3>
                <p>{c.body}</p>
                <ul>{c.checks.map((k) => <li key={k}><Icon name="check" size={16} decorative />{k}</li>)}</ul>
              </li>
            ))}</ol>
          </div>
        </section>

        <section className="section" aria-labelledby="new">
          <div className="wrap">
            <div className="section-head"><Heading id="new" variant="h2">New in Drive</Heading><TextLink href="/drive">View all</TextLink></div>
            <div className="sx-products">{tiles.map((t) => <ProductCard key={t.id} href="#" name={t.name} purpose={t.purpose} mediaLabel={t.label} />)}</div>
          </div>
        </section>

        <section className="section" aria-labelledby="help">
          <div className="wrap sx-help">
            <Heading id="help" variant="h3">After you order</Heading>
            <ul className="sx-help__list">
              {([["package", "Orders", "/account/orders"], ["return", "Returns", "/account/returns"], ["heart", "Saved", "/account/saved"], ["support", "Help", "/support"]] as const).map(([icon, label, href]) => (
                <li key={label}><a href={href}><Icon name={icon} size={20} decorative /><span>{label}</span><Icon name="chevron-right" size={16} decorative /></a></li>
              ))}
            </ul>
            <p className="muted sx-help__note">Orders, returns and saved items live in your Quincestone Account.</p>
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
