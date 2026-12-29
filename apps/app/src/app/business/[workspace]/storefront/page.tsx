import Link from "next/link";
import { notFound } from "next/navigation";
import { getStorefrontPreview } from "@/lib/storefront-preview";
import { storefrontDraftsEnabled } from "@/lib/storefront-drafts";
import styles from "./storefront.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Storefront preview", robots: { index: false, follow: false } };

export default async function StorefrontPage({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const preview = await getStorefrontPreview(workspace);
  if (preview.kind === "denied") notFound();
  const root = `/business/${encodeURIComponent(preview.business.slug)}`;

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <Link className="panel-link" href={root}>← Business overview</Link>
          <h1>Storefront</h1>
          <p className="lede">Preview your business profile as a storefront before creating a public sales channel.</p>
        </div>
        {preview.canEdit && <Link className="button" href={`${root}/setup`}>{preview.kind === "setup-required" ? "Set up profile" : "Edit profile"}</Link>}
      </header>
      {storefrontDraftsEnabled() && preview.kind === "preview" && <Link className="button" href={`${root}/storefront/studio`}>Open private Studio</Link>}
      <div className={styles.notice} role="status">Private preview · Not published · Checkout unavailable</div>
      {preview.kind === "setup-required" ? (
        <div className="panel">
          <h2>Start with your business profile</h2>
          <p>{preview.canEdit ? "Add a description and offerings to generate a private preview." : "Ask a business owner or admin to complete the business profile."}</p>
        </div>
      ) : (
        <article className={styles.preview} aria-label="Private storefront preview">
          <header className={styles.hero}>
            <p className="eyebrow">{preview.region || "Business"}</p>
            <h2>{preview.business.name}</h2>
            <p>{preview.description}</p>
          </header>
          <section className={styles.offerings}>
            <h3>Our offerings</h3>
            <ul>{preview.offerings.map((offering: string, index: number) => <li key={index}>{offering}</li>)}</ul>
            <p className="lede">Offerings are from your business profile, not published products or confirmed stock.</p>
          </section>
        </article>
      )}
    </section>
  );
}
