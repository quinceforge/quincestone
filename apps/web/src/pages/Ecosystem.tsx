import { useEffect } from "react";
import { ActionLink, CtaBand, PageHero, ProductWindow, Reveal, SectionHead } from "../components/corporate";
import { ecosystem, shopDepartments, destinations } from "../lib/destinations";
import { applySeo } from "../seo";

const layers = [
  ["Experience", ["quincestone.com", "Shop", "Deals"], "Where customers, businesses and partners meet Quincestone."],
  ["Identity and operations", ["Account", "Business OS", "Admin"], "Who you are, which business you may act for and who governs the platform."],
  ["Quincestone Core", ["Edge", "Knowledge", "Policy", "Workflow", "Human review", "Events"], "Shared intelligence and governed execution beneath every product."],
  ["One backend", ["One identity authority", "One record per real entity", "Row-level security"], "A single canonical backend, so data is never duplicated across products."],
] as const;

export function EcosystemPage() {
  useEffect(() => applySeo({ title: "The Quincestone ecosystem | Shop, Deals, Business OS, Account and Edge", description: "How Quincestone Shop, Deals, Business OS, Account, Edge and Admin fit together, who each is for and where to find it.", path: "/ecosystem" }), []);
  return <div className="cx-page">
    <PageHero eyebrow="The Quincestone ecosystem" title="Every product has one job. Together they cover the whole journey." lede="Customers discover and buy in Shop. Buyers and sellers negotiate in Deals. Businesses operate in Business OS. Everyone uses one Account. Edge provides governed intelligence underneath, and Admin is how Quincestone runs it all.">
      <ActionLink to={destinations.shop}>Visit the Shop</ActionLink>
      <ActionLink to={destinations.accountSignUp} variant="secondary">Create an account</ActionLink>
    </PageHero>

    <section className="cx-section">
      <div className="cx-container">
        <SectionHead eyebrow="Architecture" title="Four layers. One coherent system.">
          <p>Products stay separate where responsibility differs and share infrastructure where consistency matters. Signing in never grants business or operator authority by itself.</p>
        </SectionHead>
        <div className="cx-layers cx-layers--diagram">
          {layers.map(([name, members, text], index) => <Reveal key={name} className="cx-layer" delay={index * 60}>
            <span className="cx-label">{String(4 - index).padStart(2, "0")} · {name}</span>
            <ul className="cx-chips">{members.map((member) => <li key={member}>{member}</li>)}</ul>
            <p>{text}</p>
          </Reveal>)}
        </div>
      </div>
    </section>

    {ecosystem.map((product, index) => <section key={product.key} id={product.key} className={`cx-section cx-product${index % 2 ? " cx-product--flip" : ""}`}>
      <div className="cx-container cx-product__inner">
        <Reveal className="cx-product__copy">
          <p className="cx-eyebrow">{product.audience}</p>
          <h2 className="cx-h2">{product.name}</h2>
          <p className="cx-lede">{product.role}</p>
          <dl className="cx-facts cx-facts--inline">
            <div><dt>Where</dt><dd>{product.host}</dd></div>
            <div><dt>Status</dt><dd>{product.status}</dd></div>
          </dl>
          <div className="cx-actions"><ActionLink to={product.href} variant={product.key === "admin" ? "secondary" : "primary"}>{product.cta}</ActionLink></div>
        </Reveal>
        <Reveal className="cx-product__visual" delay={100}>
          {product.image
            ? <ProductWindow host={product.host} image={product.image} />
            : product.key === "shop"
              ? <div className="cx-panel"><p className="cx-label">Five departments</p><ul className="cx-departments">{shopDepartments.map((department) => <li key={department.slug}><a href={`${destinations.shop}/${department.slug}`}><strong>{department.name}</strong><span>{department.description}</span></a></li>)}</ul></div>
              : product.key === "edge"
                ? <div className="cx-panel"><p className="cx-label">Governed path</p><ol className="cx-flow">{["Interaction", "Understand", "Knowledge", "Policy", "Human review", "Authorized action", "Outcome"].map((step) => <li key={step}>{step}</li>)}</ol></div>
                : <div className="cx-panel"><p className="cx-label">Authority boundary</p><p className="cx-panel__statement">Operator authority is granted explicitly, checked on the server and audited. It is never inferred from a customer account or a workspace role.</p></div>}
        </Reveal>
      </div>
    </section>)}

    <CtaBand eyebrow="Not sure where to start?" title="Tell us what you are trying to do.">
      <ActionLink to="/customers">I want to shop</ActionLink>
      <ActionLink to="/business" variant="secondary">I run a business</ActionLink>
      <ActionLink to="/contact?reason=platform-integration" variant="secondary">I want to partner</ActionLink>
    </CtaBand>
  </div>;
}
