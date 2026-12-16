import Link from "next/link";
import { businessPath } from "@/lib/business-navigation";
import { notFound } from "next/navigation";
import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { businessActivityDate, enquiryStatusLabel, getBusinessInbox } from "@/lib/business-overview";

export default async function BusinessInbox({ params }: { params: Promise<{ workspace: string }> }) {
  const { workspace } = await params;
  const authority = await getAuthorizedBusinessBySlug(workspace);
  if (!authority) notFound();

  const inbox = await getBusinessInbox(authority.workspace.id);

  return (
    <div className="page-stack business-dashboard">
      <h1>Inbox</h1>
      <section aria-labelledby="business-review-heading">
        <h2 className="business-heading" id="business-review-heading">Awaiting review</h2>
        <Link className="business-row-link" href={businessPath(authority.workspace.slug, "reviews")}>Open human review</Link>
        {inbox.reviews === null ? <p className="muted">We couldn’t load the review queue.</p> :
          inbox.reviews.length === 0 ? <p className="muted">No enquiries are waiting for review.</p> : (
            <>
              <p className="muted">Read-only review queue. Showing up to 25 recent requests.</p>
              <ul className="business-records">
                {inbox.reviews.map((review) => (
                  <li key={review.id}>
                    <div><strong>{review.status === "in_review" ? "In review" : "Pending review"}</strong><p className="muted business-message">{review.reason}</p></div>
                    <time dateTime={review.created_at}>{businessActivityDate(review.created_at)}</time>
                  </li>
                ))}
              </ul>
            </>
          )}
      </section>
      <section aria-labelledby="business-enquiries-heading">
        <h2 className="business-heading" id="business-enquiries-heading">Recent enquiries</h2>
        <Link className="business-row-link" href={businessPath(authority.workspace.slug, "interactions")}>Open interactions</Link>
        {inbox.enquiries === null ? <p className="muted">We couldn’t load enquiries.</p> :
          inbox.enquiries.length === 0 ? <p className="muted">No customer enquiries yet.</p> : (
            <>
              <p className="muted">Showing up to 25 of the latest enquiries.</p>
              <ul className="business-records">
                {inbox.enquiries.map((enquiry) => (
                  <li key={enquiry.id}>
                    <div>
                      <strong>{enquiry.source}</strong>
                      <p className="muted">{enquiryStatusLabel(enquiry.status)}</p>
                      {enquiry.message && <p className="business-message">{enquiry.message}</p>}
                    </div>
                    <time dateTime={enquiry.created_at}>{businessActivityDate(enquiry.created_at)}</time>
                  </li>
                ))}
              </ul>
            </>
          )}
      </section>
    </div>
  );
}
