"use client";

import { useState } from "react";
import styles from "../storefront.module.css";
type Revision = { revision: number; template: string; headline: string; introduction: string; created_at: string };
type Props = { action: (form: FormData) => Promise<void>; canEdit: boolean; businessName: string; description: string; offerings: string[]; revisions: Revision[] };

export default function StudioEditor({ action, canEdit, businessName, description, offerings, revisions }: Props) {
  const latest = revisions[0];
  const [template, setTemplate] = useState(latest?.template === "compact" ? "compact" : "editorial");
  const [headline, setHeadline] = useState(latest?.headline ?? businessName);
  const [introduction, setIntroduction] = useState(latest?.introduction ?? description);
  const [source, setSource] = useState(latest?.revision ?? 0);
  return <div className={styles.studio}>
    <div className="panel">
      <h2>{latest ? `Revision ${latest.revision}` : "Create first draft"}</h2>
      {!canEdit && <p>View only. Owners and admins can save revisions.</p>}
      <form action={action} className={styles.editor}>
        <input type="hidden" name="expectedRevision" value={latest?.revision ?? 0} />
        <label>Template<select name="template" value={template} disabled={!canEdit} onChange={e => setTemplate(e.target.value)}>
          <option value="editorial">Editorial</option><option value="compact">Compact</option>
        </select></label>
        <label>Headline<input name="headline" minLength={2} maxLength={120} required value={headline} readOnly={!canEdit} onChange={e => setHeadline(e.target.value)} /></label>
        <label>Introduction<textarea name="introduction" minLength={10} maxLength={1000} required rows={6} value={introduction} readOnly={!canEdit} onChange={e => setIntroduction(e.target.value)} /></label>
        {canEdit && <button className="button" type="submit">Save new revision</button>}
      </form>
      {revisions.length > 0 && <section className={styles.history}><h3>Recent revisions</h3>
        <ul>{revisions.map(r => <li key={r.revision}><button type="button" className="panel-link" aria-pressed={source === r.revision} onClick={() => {
          setTemplate(r.template === "compact" ? "compact" : "editorial"); setHeadline(r.headline); setIntroduction(r.introduction); setSource(r.revision);
        }}>Revision {r.revision}</button></li>)}</ul>
        {canEdit && <p>Load a previous revision, then save it as a new revision to restore its design.</p>}
      </section>}
    </div>
    <article className={styles.preview} aria-label="Private design preview">
      <header className={template === "compact" ? styles.compactHero : styles.hero}>
        <p className="eyebrow">{businessName}</p><h2>{headline}</h2><p>{introduction}</p>
      </header>
      <section className={styles.offerings}><h3>Our offerings</h3><ul>{offerings.map((o, i) => <li key={i}>{o}</li>)}</ul>
        <p className="lede">Profile offerings, not published inventory.</p></section>
    </article>
  </div>;
}
