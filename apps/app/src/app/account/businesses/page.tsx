import { SectionPage } from "@/components/account/section-page";
import { listAccountBusinesses } from "@/lib/account-businesses";
import { openBusinessAction } from "./actions";
import { CreateBusinessForm } from "./create-business-form";

const NOTICES: Record<string, string> = {
  choose: "Choose the business you want to operate in this session.",
  email_unverified: "Verify your email address to create, join or open a business.",
  unavailable: "That business is not available to this session. It may require multi-factor authentication, or your membership may have changed.",
  left: "You left the business.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function BusinessesPage({ searchParams }: Props) {
  const notice = (await searchParams).notice;
  const message = typeof notice === "string" ? NOTICES[notice] : undefined;
  const businesses = await listAccountBusinesses();
  return <SectionPage eyebrow="ACCOUNT" title="Businesses" intro="Businesses you are authorized to operate with this Quincestone identity.">
    {message ? <p className="form-message" role="status">{message}</p> : null}
    {businesses.length ? <div className="card-list">{businesses.map(item => <article className="panel" key={item.workspace_id}>
      <strong>{item.workspace.name}</strong><p className="muted">Role: {item.role}</p>
      <form action={openBusinessAction}><input type="hidden" name="workspace_id" value={item.workspace_id} /><button className="text-button" type="submit">Open business →</button></form>
    </article>)}</div> : <section className="panel"><h2>No businesses yet.</h2><p className="muted">Create a business when you are ready to operate a workspace, or open an invitation link from a business owner. Your individual Account remains available without one.</p></section>}
    {businesses.length === 0 ? <CreateBusinessForm /> : null}
  </SectionPage>;
}
