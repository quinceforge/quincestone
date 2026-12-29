import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getStorefrontStudio, saveStorefrontDraft } from "@/lib/storefront-drafts";
import styles from "../storefront.module.css";
import StudioEditor from "./studio-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Private storefront studio", robots: { index: false, follow: false } };

const messages: Record<string, string> = {
  saved: "Draft revision saved.", conflict: "Another revision was saved. Review the latest draft before saving again.",
  invalid: "Your draft was not saved. Check the template and content limits.",
  unavailable: "The draft could not be saved. Reload before retrying.",
  denied: "You do not have permission to save this draft.",
  disabled: "Studio is not enabled in this environment.", "setup-required": "Complete the business profile first.",
};

async function save(slug: string, form: FormData) {
  "use server";
  const result = await saveStorefrontDraft(slug, form);
  redirect(`/business/${encodeURIComponent(slug)}/storefront/studio?result=${result.kind}`);
}

export default async function StudioPage({ params, searchParams }: {
  params: Promise<{ workspace: string }>; searchParams: Promise<{ result?: string }>;
}) {
  const { workspace } = await params;
  const studio = await getStorefrontStudio(workspace);
  if (studio.kind === "denied" || studio.kind === "disabled") notFound();
  const root = `/business/${encodeURIComponent(studio.business.slug)}`;
  const { result } = await searchParams;
  return <section className={styles.page}>
    <header><Link className="panel-link" href={`${root}/storefront`}>← Storefront</Link>
      <h1>Studio</h1><p className="lede">Design and preserve private storefront drafts.</p>
    </header>
    <div className={styles.notice}>Private workspace draft · Not published · No domain or checkout enabled</div>
    {result && Object.hasOwn(messages, result) && <p role="status">{messages[result]}</p>}
    {studio.kind === "setup-required" ? <div className="panel"><h2>Business profile required</h2><p>Complete your business profile before creating drafts.</p>{studio.canEdit && <Link className="button" href={`${root}/setup`}>Set up profile</Link>}</div> :
      <StudioEditor key={studio.revisions[0]?.revision ?? 0} action={save.bind(null, studio.business.slug)} canEdit={studio.canEdit}
        businessName={studio.business.name} description={studio.profile.description}
        offerings={studio.profile.offerings} revisions={studio.revisions} />}
  </section>;
}
