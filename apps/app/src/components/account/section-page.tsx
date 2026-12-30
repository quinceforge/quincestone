import type { ReactNode } from "react";

export function SectionPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children: ReactNode }) {
  return <div className="page-stack">
    <header className="page-header"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{intro}</p></header>
    {children}
  </div>;
}
