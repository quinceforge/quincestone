import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";
import type { ReactNode } from "react";
import "./entry.css";

export function EntryShell({ children, signup }: { children: ReactNode; signup?: boolean }) {
  return (
    <main className="identity-entry" data-theme="quincestone-app" data-signup={signup || undefined}>
      <section className="identity-entry-panel" aria-labelledby="identity-heading">
        <QuincestoneWordmark className="identity-entry-brand" aria-label="Quincestone" />
        {children}
      </section>
    </main>
  );
}
