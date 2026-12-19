import { businessPath } from "@/lib/business-navigation";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { canManageBusinessContext } from "@/lib/business-context-contract";
import { businessActivityDate, enquiryStatusLabel, getBusinessOverview } from "@/lib/business-overview";

export default async function BusinessHome({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const authority = await getAuthorizedBusinessBySlug(workspace);
  if (!authority) notFound();

  const overview = await getBusinessOverview(authority.workspace.id);
  const root = businessPath(authority.workspace.slug);
  const canManage = canManageBusinessContext(authority.role);

  return (
    <div className="page-stack business-dashboard">
      <h1>Overview</h1>
      {overview.profile === "missing" && (
        <section className="panel business-attention" aria-labelledby="business-setup-heading">
          <h2 id="business-setup-heading">Finish setting up your business</h2>
          <p className="muted">
            {canManage ? "Add what your business offers and who you serve." : "An owner or admin can complete the business profile."}
          </p>
          {canManage && <Link className="personal-primary" href={`${root}/setup`}>Continue setup</Link>}
        </section>
      )}
      <section className="panel business-attention" aria-labelledby="business-attention-heading">
        <h2 id="business-attention-heading">Needs your attention</h2>
        <dl className="business-figures">
          <div><dt>Open enquiries</dt><dd>{overview.openEnquiries ?? "Unavailable"}</dd></div>
          <div><dt>Awaiting review</dt><dd>{overview.pendingReviews ?? "Unavailable"}</dd></div>
        </dl>
        {overview.openEnquiries === 0 && overview.pendingReviews === 0 && <p className="muted">No open enquiries or pending reviews.</p>}
        <Link className={overview.profile === "missing" ? "business-row-link" : "personal-primary"} href={`${root}/inbox`}>Open inbox</Link>
      </section>
      <section aria-labelledby="business-activity-heading">
        <h2 className="business-heading" id="business-activity-heading">Recent activity</h2>
        {overview.recentEnquiries === null ? <p className="muted">We couldn’t load recent enquiries.</p> :
          overview.recentEnquiries.length === 0 ? <p className="muted">Customer enquiries will appear here when they arrive.</p> : (
            <ul className="business-records">
              {overview.recentEnquiries.map((enquiry) => (
                <li key={enquiry.id}>
                  <div><strong>{enquiry.source}</strong><p className="muted">{enquiryStatusLabel(enquiry.status)}</p></div>
                  <time dateTime={enquiry.created_at}>{businessActivityDate(enquiry.created_at)}</time>
                </li>
              ))}
            </ul>
          )}
      </section>
      <section aria-labelledby="business-profile-heading">
        <h2 className="business-heading" id="business-profile-heading">Business details</h2>
        <dl className="business-records business-details">
          <div>
            <dt>Business profile</dt>
            <dd>
              {overview.profile === "ready" ? "Complete" : overview.profile === "missing" ? "Setup required" : "Unavailable"}
              {overview.profile === "ready" && <Link className="business-row-link" href={`${root}/setup`}>View profile</Link>}
            </dd>
          </div>
          <div>
            <dt>Edge</dt>
            <dd>{overview.activeInstallations === null ? "Status unavailable" : overview.activeInstallations > 0 ? "Connected" : "No active connection"}<Link className="business-row-link" href={`${root}/integrations`}>Open integrations</Link></dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
