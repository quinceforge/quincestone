import "../corporate-content-density.css";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { CorporateEditorial } from "./CorporateEditorial";
import { groups, industries } from "../corporate-directory";
import { editorial } from "../corporate-editorial";
import { corporateJourneys } from "../corporate-040";
import { applySeo } from "../seo";

export type PageContent = {
  eyebrow: string;
  title: string;
  intro: string;
  sections?: { title: string; text: string }[];
  primaryAction?: { label: string; to: string };
  secondaryAction?: { label: string; to: string };
};

export function ContentPage({ eyebrow, title, intro, sections = [], primaryAction = { label: "Start with an assessment", to: "/assessment" }, secondaryAction = { label: "Explore the demonstration", to: "/demo/experience" } }: PageContent) {
  const location = useLocation();
  const page = location.pathname.slice(1);
  const journey = corporateJourneys[page];
  const directory = page === "platform" ? groups[0].items.slice(1) : page === "industries" ? industries : [];
  const primary = journey?.primary ?? primaryAction;
  const secondary = journey?.secondary ?? secondaryAction;
  const family = journey?.family ?? "company";
  const example = (family === "capability" || family === "industry") ? editorial[page] : undefined;

  useEffect(() => {
    applySeo({
      title: `${title} — Quincestone`,
      description: intro,
      path: location.pathname,
    });
  }, [title, intro, location.pathname]);

  return (
    <>
      <section className={`page-hero corporate-content-hero qs040-hero--${journey?.family ?? "company"}`}>
        <div className="qs045-content-copy"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lede">{intro}</p>
        <div className="actions"><Link className="button" to={primary.to}>{primary.label}</Link><Link className="text-link" to={secondary.to}>{secondary.label} →</Link></div></div>
        {example && <aside className="qs045-context" aria-label="Illustrative context"><p className="eyebrow">{family === "industry" ? "Illustrative industry context" : "In practice"}</p><h2>{example.heading}</h2><p>{example.scenario}</p></aside>}
      </section>
      {directory.length > 0 && <section className="qs043-directory" aria-labelledby="qs043-directory-title"><h2 id="qs043-directory-title">{page === "platform" ? "Find the stage your business needs." : "Explore your industry."}</h2><div className="qs043-directory-grid">{directory.map(item => <Link key={item.to} to={item.to}><strong>{item.label}</strong><span>{item.description}</span><span aria-hidden="true" className="qs043-directory-arrow">→</span></Link>)}</div></section>}
      {sections.length > 0 && <section className={`section grid corporate-content-grid qs040-grid--${journey?.family ?? "company"}`} aria-label={`${eyebrow} capabilities`}>{sections.map((item) => <article className="panel corporate-content-card" key={item.title}><h2>{item.title}</h2><p>{item.text}</p></article>)}</section>}
      <CorporateEditorial page={page} contextInHero={!!example} />
    </>
  );
}
