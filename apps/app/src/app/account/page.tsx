import Link from "next/link";
import { listOrders } from "@/lib/account/orders";

const activeOrderStatuses = new Set(["pending_payment", "paid", "fulfillment_required", "fulfilled"]);
const orderLabels: Record<string, string> = {
  pending_payment: "Awaiting payment",
  fulfillment_required: "Preparing your order",
};

const shortcuts = [
  { label: "Saved items", href: "/account/saved" },
  { label: "Delivery addresses", href: "/account/addresses" },
  { label: "Get help", href: "/account/support" },
] as const;

export default async function OverviewPage() {
  const orders = await listOrders();
  const latest = orders.data?.find((order) => activeOrderStatuses.has(order.status)) ?? orders.data?.[0];
  const status = latest?.status.replaceAll("_", " ");

  return (
    <div className="page-stack personal-overview">
      <h1>Overview</h1>
      <section className="panel personal-order-summary" aria-labelledby="personal-orders-title">
        <h2 id="personal-orders-title">Your orders</h2>
        {orders.error ? (
          <>
            <p className="muted">We couldn’t load your orders right now.</p>
            <Link className="personal-primary" href="/account/orders">Open orders</Link>
          </>
        ) : latest && status ? (
          <>
            <p className="personal-order-id">Order #{latest.order_number}</p>
            <p className="muted">{orderLabels[latest.status] ?? (status.charAt(0).toUpperCase() + status.slice(1))}</p>
            <div className="personal-order-actions">
              <Link className="personal-primary" href={`/account/orders/${latest.id}`}>View order</Link>
              <Link className="text-link" href="/account/orders">All orders</Link>
            </div>
          </>
        ) : (
          <>
            <p className="muted">You haven’t placed an order yet.</p>
            <a className="personal-primary" href="https://shop.quincestone.com">Explore the Shop</a>
          </>
        )}
      </section>
      <nav className="personal-shortcuts" aria-label="Quick links">
        {shortcuts.map(({ label, href }) =>
          <Link key={href} href={href}>
            <span>{label}</span><span aria-hidden="true">›</span>
          </Link>,
        )}
      </nav>
    </div>
  );
}
