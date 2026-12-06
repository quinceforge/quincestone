import { AppShell, Avatar, Button, DataTable, DescriptionList, EcosystemSwitcher, IconButton, PageHeader, Status, Switch, TextLink, type Column } from "../../engineering/packages/ui/src";
import { Illustrative, destinations } from "./common";

type Order = { id: string; ref: string; placed: string; items: string; state: "processing" | "shipped" | "delivered" };
const orders: Order[] = [
  { id: "1", ref: "Order 0003", placed: "Placeholder date", items: "1 item", state: "processing" },
  { id: "2", ref: "Order 0002", placed: "Placeholder date", items: "2 items", state: "shipped" },
  { id: "3", ref: "Order 0001", placed: "Placeholder date", items: "1 item", state: "delivered" },
];
const tone = { processing: "pending", shipped: "info", delivered: "success" } as const;
const columns: Column<Order>[] = [
  { key: "ref", header: "Order", cell: (o) => o.ref, primary: true },
  { key: "placed", header: "Placed", cell: (o) => o.placed, hideBelow: "lg" },
  { key: "items", header: "Items", cell: (o) => o.items },
  { key: "state", header: "Status", cell: (o) => <Status tone={tone[o.state]}>{o.state[0].toUpperCase() + o.state.slice(1)}</Status> },
];

export const accountNav = [
  { items: [
    { label: "Overview", href: "/account", icon: "home" as const, current: true },
    { label: "Orders", href: "/account/orders", icon: "package" as const },
    { label: "Saved", href: "/account/saved", icon: "heart" as const },
    { label: "Addresses", href: "/account/addresses", icon: "pin" as const },
    { label: "Businesses", href: "/account/businesses", icon: "workspace" as const },
    { label: "Support", href: "/account/support", icon: "support" as const },
  ] },
  { label: "Settings", items: [
    { label: "Profile", href: "/account/profile", icon: "user" as const },
    { label: "Security", href: "/account/security", icon: "shield" as const },
    { label: "Payments", href: "/account/payments", icon: "card" as const },
  ] },
];

export default function Account() {
  return (
    <AppShell app="account" groups={accountNav}
      topActions={<><EcosystemSwitcher current="account" destinations={destinations} /><IconButton icon="bell" label="Notifications" /><Avatar name="Full Name" /></>}>
      <Illustrative />
      <div className="page">
        <PageHeader eyebrow="Account" title="Overview" meta={<>Signed in as name@example.com</>} actions={<Button variant="secondary" icon="edit">Edit profile</Button>} />
        <div className="split">
          <section aria-labelledby="orders">
            <h2 id="orders" className="panel-title">Recent orders<a href="/account/orders">All orders</a></h2>
            <DataTable caption="Recent orders" columns={columns} rows={orders} rowHref={(o) => `/account/orders/${o.id}`} />
          </section>
          <div className="aside">
            <section aria-labelledby="biz">
              <h2 id="biz" className="panel-title">Businesses<a href="/account/businesses">Manage</a></h2>
              <ul className="list-rows">
                <li><Avatar name="Workspace A" size={24} /><span>Workspace A<small>Business OS</small></span><Status tone="accent" subtle>Owner</Status></li>
                <li><Avatar name="Workspace B" size={24} /><span>Workspace B<small>Business OS</small></span><Status subtle>Member</Status></li>
              </ul>
              <p className="authority"><span>Workspace roles come from each workspace. Your account alone does not grant business access.</span></p>
            </section>
            <section aria-labelledby="sec">
              <h2 id="sec" className="panel-title">Security</h2>
              <DescriptionList items={[{ term: "Email", detail: "name@example.com" }, { term: "Password", detail: <TextLink href="/account/security">Change</TextLink> }]} />
              <div className="mt-4"><Switch label="Two-step verification" description="Ask for a code when signing in on a new device." /></div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
