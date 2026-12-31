import Link from "next/link";
import { notFound } from "next/navigation";
import { CUSTOMER_PAGE_SIZE, getBusinessCustomerDirectory } from "@/lib/business-customers";

export const dynamic = "force-dynamic";

export default async function BusinessCustomersPage({ params, searchParams }: {
  params: Promise<{ workspace: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { workspace: slug } = await params;
  const { page } = await searchParams;
  const directory = await getBusinessCustomerDirectory(slug, page);
  if (directory.status === "denied") notFound();
  const root = `/business/${encodeURIComponent(slug)}`;
  const href = `${root}/customers`;
  return <section className="page-section">
    <span className="eyebrow">Business · {directory.workspaceName}</span>
    <h1>Customers</h1>
    <p className="lede">People and organizations recorded in this workspace.</p>
    <p><Link href={`${root}/demand`}>Record customer enquiry →</Link></p>
    {directory.status === "unavailable" ? <div className="panel panel-empty" role="status">
      <h2>Customers unavailable</h2><p>We could not load your customer records. Please try again later.</p><Link href={href}>Retry directory</Link>
    </div> : <>
      <p className="muted">{directory.total} {directory.total === 1 ? "customer" : "customers"}</p>
      {directory.total === 0 ? <div className="panel panel-empty">
        <h2>No customers yet</h2><p>Record a customer enquiry to create or reuse a customer record through the authorized intake workflow.</p><Link href={`${root}/demand`}>View customer activity</Link>
      </div> : directory.customers.length === 0 ? <div className="panel panel-empty">
        <h2>No records on this page</h2><Link href={href}>Return to first page</Link>
      </div> : <div className="record-list" aria-label="Workspace customers">
        {directory.customers.map(customer => <article className="record" key={customer.id}>
          <div style={{ minWidth: 0, overflowWrap: "anywhere" }}><h2>{customer.full_name}</h2><p className="muted">{customer.email ?? "No email recorded"}</p></div>
        </article>)}
      </div>}
      {directory.total > CUSTOMER_PAGE_SIZE && <nav aria-label="Customer directory pagination" style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 24 }}>
        {directory.page > 1 && <Link href={`${href}?page=${directory.page - 1}`}>Previous page</Link>}
        <span>Page {directory.page}</span>
        {directory.page < 9999 && directory.page * CUSTOMER_PAGE_SIZE < directory.total && <Link href={`${href}?page=${directory.page + 1}`}>Next page</Link>}
      </nav>}
    </>}
  </section>;
}
