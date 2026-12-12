import Link from "next/link";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient } from "@/lib/commerce";
import { exceptionNext, fulfillmentNext, returnNext } from "@/lib/operations-command";
import { runOperationsCommand } from "./actions";

export const dynamic = "force-dynamic";

const label = (value: unknown) => typeof value === "string" ? value.toUpperCase().replaceAll("_", " ") : "UNKNOWN";
const when = (value: unknown) => typeof value === "string" ? new Date(value).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "";
const one = <T,>(value: T | T[] | null | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;

function Unavailable({ what }: { what: string }) {
  return <p role="alert">{what} could not be loaded. Do not infer that none exist.</p>;
}

export default async function CommerceOperationsControlPage() {
  try { await requirePlatformRole("operator"); } catch {
    return <main className="main"><div className="content"><div className="eyebrow">COMMERCE / AUTHORITY REQUIRED</div><h1>Operations are fail-closed.</h1><p className="lede">Sign in with an authorized Quincestone operations identity. No privileged data was loaded.</p></div></main>;
  }
  const supabase = createCommerceAuthorityClient();
  const [exceptions, levels, locations, reservations, fulfillments, returns, purchaseOrders] = await Promise.all([
    supabase.from("commerce_operational_exceptions").select("id,kind,severity,status,variant_id,order_id,reference_type,reference_id,details,occurrences,last_seen_at").in("status", ["open", "acknowledged"]).order("last_seen_at", { ascending: false }).limit(50),
    supabase.from("commerce_inventory_levels").select("variant_id,location_id,on_hand,reserved,available,updated_at,variant:commerce_variants(sku),location:commerce_stock_locations(code,name,active,sellable)").order("updated_at", { ascending: false }).limit(100),
    supabase.from("commerce_stock_locations").select("id,code,name,kind,active,sellable").order("allocation_priority"),
    supabase.from("commerce_inventory_reservations").select("id,order_id,quantity,status,expires_at,release_reason,created_at,variant:commerce_variants(sku),location:commerce_stock_locations(code)").order("created_at", { ascending: false }).limit(25),
    supabase.from("commerce_fulfillments").select("id,order_id,source,status,carrier,tracking_number,created_at,order:commerce_orders(order_number,status)").not("status", "in", "(delivered)").order("created_at").limit(50),
    supabase.from("commerce_returns").select("id,order_id,status,reason,created_at,order:commerce_orders(order_number)").not("status", "in", "(closed)").order("created_at").limit(50),
    supabase.from("commerce_purchase_orders").select("id,po_number,status,currency,expected_at,created_at,supplier:commerce_suppliers(name)").in("status", ["draft", "submitted", "partially_received"]).order("created_at").limit(25),
  ]);
  const activeLocations = (locations.data || []).filter((location) => location.active);

  return <main className="main"><div className="content">
    <div className="header"><div><div className="eyebrow">COMMERCE / OPERATIONS CONTROL</div><h1>Stock, fulfillment and returns.</h1><p className="lede">Every figure here is read from the commerce authority. Every command is re-authorized, state-checked and audited by the database.</p></div><div className="status"><div className="status-label">Open exceptions</div><div className="status-value">{exceptions.error ? "?" : exceptions.data?.length ?? 0}</div></div></div>

    <section className="section commerce-table" id="exceptions">
      <div className="section-heading"><div><div className="eyebrow">EXCEPTIONS</div><h2>Operational exceptions</h2></div>
        <div className="media-actions">
          <form action={runOperationsCommand}><input type="hidden" name="action" value="detect-mismatches" /><button className="draft-submit" type="submit">Run reconciliation</button></form>
          <form action={runOperationsCommand}><input type="hidden" name="action" value="expire-reservations" /><button className="draft-submit" type="submit">Release expired holds</button></form>
        </div>
      </div>
      {exceptions.error ? <Unavailable what="Exceptions" /> : !exceptions.data?.length ? <p>No open exceptions are recorded.</p> : <div className="commerce-product-list">{exceptions.data.map((item) => <article className="commerce-product-row" key={item.id}>
        <div><span className="product-collection">{label(item.severity)} · {item.occurrences}x · last {when(item.last_seen_at)}</span><h3>{label(item.kind)}</h3><p>{item.reference_type}:{item.reference_id}{item.order_id ? ` · order ${item.order_id}` : ""}</p><p>{JSON.stringify(item.details)}</p></div>
        <form className="catalog-command" action={runOperationsCommand}>
          <input type="hidden" name="action" value="exception-triage" /><input type="hidden" name="id" value={item.id} /><input type="hidden" name="expected" value={item.status} />
          <label>Decision ({label(item.status)})<select name="target">{(exceptionNext[item.status] || []).map((target) => <option key={target} value={target}>{label(target)}</option>)}</select></label>
          <label>Resolution note<textarea name="note" maxLength={2000} placeholder="Required to resolve or dismiss (10+ characters)" /></label>
          <button type="submit">Record triage</button>
        </form>
      </article>)}</div>}
    </section>

    <section className="section commerce-table" id="inventory">
      <div className="section-heading"><div><div className="eyebrow">INVENTORY</div><h2>Levels by location</h2></div></div>
      {levels.error || locations.error ? <Unavailable what="Inventory levels" /> : !levels.data?.length ? <p>No stock has been counted or received into any location.</p> : <div className="commerce-product-list">{levels.data.map((level) => { const variant = one(level.variant), location = one(level.location); return <article className="commerce-product-row" key={`${level.variant_id}:${level.location_id}`}>
        <div><span className="product-collection">{location?.code} · {location?.active ? (location?.sellable ? "SELLABLE" : "NOT SELLABLE") : "INACTIVE"}</span><h3>{variant?.sku}</h3><p>on hand {level.on_hand} · reserved {level.reserved} · available {level.available}</p></div>
        <form className="catalog-command" action={runOperationsCommand}>
          <input type="hidden" name="action" value="inventory-count" /><input type="hidden" name="variant" value={level.variant_id} /><input type="hidden" name="location" value={level.location_id} /><input type="hidden" name="version" value={level.updated_at} />
          <label>Counted quantity<input name="counted" inputMode="numeric" pattern="\d+" required /></label>
          <label>Count reason<input name="reason" minLength={3} maxLength={500} required /></label>
          <button type="submit">Record count</button>
        </form>
      </article>; })}</div>}
      <p>Locations: {locations.error ? "unavailable" : activeLocations.length ? activeLocations.map((location) => `${location.code} (${label(location.kind)})`).join(", ") : "none"}. Creating locations and first counts for new SKUs use the database commands directly; that screen is DEFERRED.</p>
    </section>

    <section className="section commerce-table" id="reservations">
      <div className="section-heading"><div><div className="eyebrow">RESERVATIONS</div><h2>Recent stock holds</h2></div></div>
      {reservations.error ? <Unavailable what="Reservations" /> : !reservations.data?.length ? <p>No reservations are recorded.</p> : <div className="commerce-product-list">{reservations.data.map((hold) => <article className="commerce-product-row" key={hold.id}>
        <div><span className="product-collection">{label(hold.status)}{hold.release_reason ? ` · ${label(hold.release_reason)}` : ""}</span><h3>{one(hold.variant)?.sku} x {hold.quantity}</h3><p>order {hold.order_id} · {one(hold.location)?.code}</p></div>
        <div className="product-lifecycle"><span>created {when(hold.created_at)}</span>{hold.status === "active" ? <small>expires {when(hold.expires_at)}</small> : null}</div>
      </article>)}</div>}
    </section>

    <section className="section commerce-table" id="fulfillment">
      <div className="section-heading"><div><div className="eyebrow">FULFILLMENT</div><h2>Open fulfillments</h2></div></div>
      {fulfillments.error ? <Unavailable what="Fulfillments" /> : !fulfillments.data?.length ? <p>No open fulfillments.</p> : <div className="commerce-product-list">{fulfillments.data.map((item) => { const order = one(item.order); const next = fulfillmentNext[item.status] || []; return <article className="commerce-product-row" key={item.id}>
        <div><span className="product-collection">{label(item.source)} · ORDER {label(order?.status)}</span><h3>Order #{order?.order_number} · {label(item.status)}</h3><p>{item.carrier ? `${item.carrier} ${item.tracking_number || ""}` : "No shipment recorded"}</p></div>
        {next.length ? <form className="catalog-command" action={runOperationsCommand}>
          <input type="hidden" name="action" value="fulfillment-transition" /><input type="hidden" name="id" value={item.id} /><input type="hidden" name="expected" value={item.status} />
          <label>Next state<select name="target">{next.map((target) => <option key={target} value={target}>{label(target)}</option>)}</select></label>
          <label>Carrier (to ship)<input name="carrier" maxLength={80} /></label>
          <label>Tracking number<input name="trackingNumber" maxLength={120} /></label>
          <label>Tracking link (HTTPS)<input name="trackingUrl" type="url" maxLength={500} /></label>
          <label>Note<textarea name="note" maxLength={2000} placeholder="Required to cancel (10+ characters)" /></label>
          <button type="submit">Record transition</button>
        </form> : <p>No further transitions.</p>}
      </article>; })}</div>}
    </section>

    <section className="section commerce-table" id="returns">
      <div className="section-heading"><div><div className="eyebrow">RETURNS</div><h2>Open returns</h2></div></div>
      {returns.error ? <Unavailable what="Returns" /> : !returns.data?.length ? <p>No open returns.</p> : <div className="commerce-product-list">{returns.data.map((item) => { const next = returnNext[item.status] || []; return <article className="commerce-product-row" key={item.id}>
        <div><span className="product-collection">ORDER #{one(item.order)?.order_number} · requested {when(item.created_at)}</span><h3>{label(item.status)}</h3><p>{item.reason}</p></div>
        {next.length ? <form className="catalog-command" action={runOperationsCommand}>
          <input type="hidden" name="action" value="return-transition" /><input type="hidden" name="id" value={item.id} /><input type="hidden" name="expected" value={item.status} />
          <label>Decision<select name="target">{next.map((target) => <option key={target} value={target}>{label(target)}</option>)}</select></label>
          <label>Decision note<textarea name="note" maxLength={2000} placeholder="Required to approve, reject or close (10+ characters)" /></label>
          <button type="submit">Record decision</button>
        </form> : <p>{item.status === "in_transit" || item.status === "approved" ? "Receiving and restock run through commerce_receive_return; that screen is DEFERRED." : "Awaiting the payment workstream."}</p>}
      </article>; })}</div>}
    </section>

    <section className="section commerce-table" id="purchase-orders">
      <div className="section-heading"><div><div className="eyebrow">PURCHASING</div><h2>Open purchase orders</h2></div></div>
      {purchaseOrders.error ? <Unavailable what="Purchase orders" /> : !purchaseOrders.data?.length ? <p>No open purchase orders.</p> : <div className="commerce-product-list">{purchaseOrders.data.map((po) => <article className="commerce-product-row" key={po.id}>
        <div><span className="product-collection">{one(po.supplier)?.name} · {po.currency}</span><h3>PO-{po.po_number} · {label(po.status)}</h3><p>{po.expected_at ? `expected ${po.expected_at}` : "no expected date"}</p></div>
      </article>)}</div>}
      <p>Supplier verification, purchase order creation and receiving are governed database commands. Their screens are DEFERRED.</p>
    </section>

    <Link className="text-link" href="/commerce">Back to commerce</Link>
  </div></main>;
}
