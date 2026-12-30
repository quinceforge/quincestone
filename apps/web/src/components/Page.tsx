import "../corporate-content-density.css";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { CorporateEditorial } from "./CorporateEditorial";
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
  const journey = corporateJourneys[location.pathname.slice(1)];
  const primary = journey?.primary ?? primaryAction;
  const secondary = journey?.secondary ?? secondaryAction;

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
        <p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lede">{intro}</p>
        <div className="actions"><Link className="button" to={primary.to}>{primary.label}</Link><Link className="text-link" to={secondary.to}>{secondary.label} →</Link></div>
      </section>
      {sections.length > 0 && <section className={`section grid corporate-content-grid qs040-grid--${journey?.family ?? "company"}`} aria-label={`${eyebrow} capabilities`}>{sections.map((item) => <article className="panel corporate-content-card" key={item.title}><h2>{item.title}</h2><p>{item.text}</p></article>)}</section>}
      <CorporateEditorial page={location.pathname.slice(1)} />
    </>
  );
}
