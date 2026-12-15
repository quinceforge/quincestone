"use client";

import type { ReactNode } from "react";
import { ShopLink as Link } from "../lib/navigation";
import { departments, type Department } from "../lib/departments";
import { ProductCard, useCatalog } from "./ShopElite";
import "../shop-home.css";

const accountOrigin = "https://app.quincestone.com";

function Icon({ name }: { name: Department["key"] | "search" | "compare" | "standard" }) {
  const paths: Record<string, ReactNode> = {
    drive: <><circle cx="24" cy="24" r="15" /><circle cx="24" cy="24" r="4" /><path d="M9.5 21h10.6M27.9 21h10.6M24 28v11" /></>,
    home: <><path d="M8 22 24 9l16 13" /><path d="M12 19v19h24V19" /><path d="M20 38V27h8v11" /></>,
    pet: <><circle cx="15" cy="18" r="3.4" /><circle cx="24" cy="13" r="3.4" /><circle cx="33" cy="18" r="3.4" /><path d="M24 22c-6 0-11 7.5-11 12 0 3 2.5 4.5 5.5 4.5 2.2 0 3.6-1.2 5.5-1.2s3.3 1.2 5.5 1.2c3 0 5.5-1.5 5.5-4.5 0-4.5-5-12-11-12Z" /></>,
    travel: <><rect x="11" y="15" width="26" height="22" rx="3" /><path d="M19 15v-4h10v4M18 15v22M30 15v22M16 41h2M30 41h2" /></>,
    work: <><rect x="9" y="12" width="30" height="20" rx="2" /><path d="M5 36h38M19 36l1-4h8l1 4" /></>,
    search: <><circle cx="21" cy="21" r="10" /><path d="m28.5 28.5 9 9" /></>,
    compare: <><rect x="8" y="11" width="13" height="26" rx="2" /><rect x="27" y="11" width="13" height="26" rx="2" /><path d="M12 18h5M12 23h5M31 18h5M31 23h5" /></>,
    standard: <><path d="M24 7 38 12v11c0 9-6 15-14 18-8-3-14-9-14-18V12Z" /><path d="m17.5 24 4.5 4.5 8.5-9" /></>,
  };
  return <svg className="qsh-icon" viewBox="0 0 48 48" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

function Arrow() {
  return <svg className="qsh-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8h10M9 4l4 4-4 4" /></svg>;
}

function SectionHead({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return <header className="qsh-head"><div><p className="qsh-eyebrow">{eyebrow}</p><h2 id={id}>{title}</h2></div>{children ? <div className="qsh-head-aside">{children}</div> : null}</header>;
}

function HeroWindow() {
  return <div className="qsh-window" aria-label="Shop departments">
    <div className="qsh-window-bar" aria-hidden="true"><span /><span /><span /><em>shop.quincestone.com</em></div>
    <Link className="qsh-window-search" to="/search"><Icon name="search" /><span>Search the Shop</span><kbd aria-hidden="true">/</kbd></Link>
    <ul className="qsh-window-grid">
      {departments.map((department) => <li key={department.key}><Link className={`qsh-chip qsh-tone-${department.key}`} to={department.to}><Icon name={department.key} /><strong>{department.name}</strong></Link></li>)}
      <li><Link className="qsh-chip qsh-chip-all" to="/products"><strong>Shop all</strong><Arrow /></Link></li>
    </ul>
    <div className="qsh-window-foot"><span>Prices confirmed at checkout</span><span>Secure checkout by Stripe</span></div>
  </div>;
}

function Featured() {
  const { products, loading, error } = useCatalog();
  if (products.length) return <div className="qsh-products">{products.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}</div>;
  const [title, body] = error
    ? ["The collection could not be loaded.", "Refresh the page in a moment. Quincestone never fills a failed catalogue with placeholder products."]
    : loading
      ? ["Loading the collection.", "Only products that have been approved for sale appear here."]
      : ["Our first products are being finalised.", "Every product is checked for quality, usefulness, fair pricing and reliable delivery before it goes on sale. When the first ones are approved, they will appear here with their real prices and photography."];
  return <div className="qsh-empty" role="status">
    <div className="qsh-empty-art" aria-hidden="true">{departments.map((department) => <span key={department.key} className={`qsh-tone-${department.key}`}><Icon name={department.key} /></span>)}</div>
    <div><h3>{title}</h3><p>{body}</p>{!loading && !error && <div className="qsh-actions"><Link className="qsh-btn qsh-btn-secondary" to="/standard">How we choose<Arrow /></Link></div>}</div>
  </div>;
}

const discovery = [
  { icon: "search", title: "Search everything", body: "Look up a product, a use or a department and see what matches.", to: "/search", cta: "Search the Shop" },
  { icon: "compare", title: "Compare side by side", body: "Choose up to four products and see how their details differ.", to: "/compare", cta: "Compare products" },
  { icon: "standard", title: "How we choose", body: "The checks a product passes before it is offered for sale.", to: "/standard", cta: "Read our standard" },
] as const;

const experience = [
  ["Your bag stays with you", "Items you add are kept in your bag on this device until you are ready to check out."],
  ["Prices you can rely on", "Every price is checked again on our servers at checkout, so what you pay matches what is published."],
  ["One Quincestone Account", "Keep your profile and delivery addresses in your Quincestone Account, ready for the next order."],
] as const;

const confidence = [
  ["Checkout", "Card details are entered on Stripe's secure checkout page. Quincestone never sees or stores your full card number."],
  ["Payment", "An order is confirmed only after Stripe confirms the payment, not when your browser returns from checkout."],
  ["Delivery", "Availability and delivery timing are shown only from verified fulfilment information, never estimated for appearance.", "/shipping"],
  ["Returns", "Returns follow the policy published for each product and order.", "/returns"],
  ["Support", "Shipping, returns and support each have their own page, so you always know where to look.", "/support"],
] as const;

export function ShopHome() {
  return <div className="qsh-page">
    <section className="qsh-hero" aria-labelledby="qsh-hero-title">
      <div className="qsh-hero-copy">
        <p className="qsh-pill"><span aria-hidden="true" />Quincestone Shop</p>
        <h1 id="qsh-hero-title">Better things for <em>every part of life.</em></h1>
        <p className="qsh-lede">Discover products for your home, drive, pets, travel and work, thoughtfully brought together to make everyday choices simpler.</p>
        <div className="qsh-actions">
          <Link className="qsh-btn qsh-btn-primary" to="/products">Explore the Shop<Arrow /></Link>
          <a className="qsh-btn qsh-btn-secondary" href="#categories">Discover categories</a>
        </div>
      </div>
      <div className="qsh-hero-visual"><HeroWindow /></div>
    </section>

    <section className="qsh-section" id="categories" aria-labelledby="qsh-categories-title">
      <SectionHead id="qsh-categories-title" eyebrow="Departments" title="Five departments, one standard.">
        <p>Each department covers a different part of everyday life. Every product in it meets the same standard before it is sold.</p>
      </SectionHead>
      <ul className="qsh-departments">
        {departments.map((department, index) => <li key={department.key}>
          <Link className={`qsh-department qsh-tone-${department.key}`} to={department.to}>
            <span className="qsh-department-index">{String(index + 1).padStart(2, "0")}</span>
            <Icon name={department.key} />
            <span className="qsh-department-copy"><strong>{department.name}</strong><span>{department.line}</span></span>
            <span className="qsh-department-cta">Shop {department.name}<Arrow /></span>
          </Link>
        </li>)}
        <li><Link className="qsh-department qsh-department-all" to="/products"><span className="qsh-department-copy"><strong>Shop everything</strong><span>Every approved product across all five departments.</span></span><span className="qsh-department-cta">All products<Arrow /></span></Link></li>
      </ul>
    </section>

    <section className="qsh-section" aria-labelledby="qsh-featured-title">
      <SectionHead id="qsh-featured-title" eyebrow="Featured" title="Selected, not stacked.">
        <Link className="qsh-link" to="/products">View all products<Arrow /></Link>
      </SectionHead>
      <Featured />
    </section>

    <section className="qsh-section" aria-labelledby="qsh-discover-title">
      <SectionHead id="qsh-discover-title" eyebrow="Ways to explore" title="Find what fits, faster." />
      <ul className="qsh-discover">
        {discovery.map((item) => <li key={item.title}><Link className="qsh-discover-card" to={item.to}><Icon name={item.icon} /><strong>{item.title}</strong><p>{item.body}</p><span className="qsh-link">{item.cta}<Arrow /></span></Link></li>)}
      </ul>
    </section>

    <section className="qsh-section qsh-experience" aria-labelledby="qsh-experience-title">
      <SectionHead id="qsh-experience-title" eyebrow="Shopping with Quincestone" title="Simple from first look to checkout." />
      <ol className="qsh-steps">{experience.map(([title, body], index) => <li key={title}><span>{String(index + 1).padStart(2, "0")}</span><strong>{title}</strong><p>{body}</p></li>)}</ol>
    </section>

    <section className="qsh-band" aria-labelledby="qsh-trust-title">
      <div className="qsh-band-inner">
        <SectionHead id="qsh-trust-title" eyebrow="Buy with confidence" title="Clear about what happens after you pay.">
          <p>What we can tell you, we tell you plainly. What is not available yet, we do not promise.</p>
        </SectionHead>
        <dl className="qsh-confidence">{confidence.map(([title, body, to]) => <div key={title}><dt>{title}</dt><dd>{body}{to ? <> <Link className="qsh-link" to={to}>Read more<Arrow /></Link></> : null}</dd></div>)}</dl>
      </div>
    </section>

    <section className="qsh-closing" aria-labelledby="qsh-closing-title">
      <h2 id="qsh-closing-title">Start with what you need today.</h2>
      <p>Browse the departments, search for something specific or create a Quincestone Account for your details and addresses.</p>
      <div className="qsh-actions">
        <Link className="qsh-btn qsh-btn-primary" to="/products">Explore the Shop<Arrow /></Link>
        <a className="qsh-btn qsh-btn-secondary" href={`${accountOrigin}/sign-up?next=%2Faccount`}>Create an account</a>
      </div>
    </section>
  </div>;
}
