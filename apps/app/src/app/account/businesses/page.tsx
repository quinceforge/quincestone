import Link from "next/link";
import { SectionPage } from "@/components/account/section-page";
import {
  BusinessDirectoryUnavailableError,
  listAccountBusinesses,
} from "@/lib/account-businesses";
import { CreateBusinessForm } from "./create-business-form";

export default async function BusinessesPage() {
  const businesses = await listAccountBusinesses().catch((error: unknown) => {
    if (error instanceof BusinessDirectoryUnavailableError) return null;
    throw error;
  });

  return (
    <SectionPage eyebrow="ACCOUNT" title="Businesses" intro="Open a workspace you have access to.">
      {businesses === null ? (
        <section className="panel" aria-labelledby="businesses-unavailable">
          <h2 id="businesses-unavailable">Business access is temporarily unavailable</h2>
          <p className="muted">Try again in a moment. You can still use your Personal account.</p>
          <Link className="text-link" href="/account">Back to Personal overview</Link>
        </section>
      ) : businesses.length > 0 ? (
        <div className="card-list">
          {businesses.map(item => (
            <article className="panel" key={item.workspace_id}>
              <strong>{item.workspace.name}</strong>
              <p className="muted">Role: {item.role}</p>
              <Link className="text-link" href={`/business/${encodeURIComponent(item.workspace.slug)}`}>
                Open business →
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <>
          <section className="panel">
            <h2>No businesses yet</h2>
            <p className="muted">Create a business to set up your workspace.</p>
          </section>
          <CreateBusinessForm />
        </>
      )}
    </SectionPage>
  );
}
