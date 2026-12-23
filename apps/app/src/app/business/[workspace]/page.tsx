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
      <p className="muted">Your business at a glance. Review customer requests, decisions and the next step.</p>
      <nav aria-label="Business quick actions" className="business-quick-actions">
        <Link className="business-row-link" href={`${root}/interactions`}>Customers and enquiries</Link>
        <Link className="business-row-link" href={`${root}/inbox`}>Work inbox</Link>
        <Link className="business-row-link" href={`${root}/reviews`}>Human review</Link>
        <Link className="business-row-link" href={`${root}/tools`}>All business tools</Link>
      </nav>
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
      <section className="panel" aria-labelledby="business-next-step-heading">
        <h2 id="business-next-step-heading">Your next step</h2>
        {overview.profile === "missing" ? (
          <p className="muted">{canManage ? "Complete your business profile before connecting customer channels." : "Ask a workspace owner or admin to finish business setup."}</p>
        ) : overview.profile === "unavailable" ? (
          <p className="muted">Business setup status is temporarily unavailable. Try again before taking further action.</p>
        ) : overview.pendingReviews !== null && overview.pendingReviews > 0 ? (
          <p className="muted">A customer request needs an authorized human decision.</p>
        ) : overview.openEnquiries !== null && overview.openEnquiries > 0 ? (
          <p className="muted">Review incoming enquiries and decide what work should happen next.</p>
        ) : overview.activeInstallations === 0 ? (
          <p className="muted">Connect an approved customer channel to begin receiving enquiries.</p>
        ) : (
          <p className="muted">Review your recent activity and check for new customer requests.</p>
        )}
        {overview.profile === "missing" && canManage ? <Link className="business-row-link" href={`${root}/setup`}>Complete setup</Link>
          : overview.pendingReviews !== null && overview.pendingReviews > 0 ? <Link className="business-row-link" href={`${root}/reviews`}>Open human review</Link>
          : overview.openEnquiries !== null && overview.openEnquiries > 0 ? <Link className="business-row-link" href={`${root}/inbox`}>Review enquiries</Link>
          : overview.profile === "ready" && overview.activeInstallations === 0 ? <Link className="business-row-link" href={`${root}/integrations`}>Connect Edge</Link>
          : <Link className="business-row-link" href={`${root}/inbox`}>Open work inbox</Link>}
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
