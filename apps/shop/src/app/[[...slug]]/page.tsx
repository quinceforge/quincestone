import { OrderReceipt } from "../../components/OrderReceipt";
import Link from "next/link";
import type { Metadata } from "next";
import { departmentLabel, normalizeDepartment } from "../../lib/departments";
import { redirect } from "next/navigation";
import { ShopHomeEditorial, ShopStandardPage, ShopFieldNotesPage } from "../../views/ShopEditorialPages";
import { ShopEliteCollection, ShopEliteProduct, ShopEliteSearch, ShopEliteCompare, ShopEnquiry, ShopBag } from "../../views/ShopElite";

type PageProps = { searchParams: Promise<Record<string,string|string[]|undefined>>; params: Promise<{ slug?: string[] }> };

const collectionRoutes: Record<string, string | undefined> = {
  discover: undefined,
  featured: undefined,
  new: undefined,
  collections: undefined,
  products: "products",
};

function TruthPage({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return <section className="shop-status-page"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{text}</p><a className="action" href="https://app.quincestone.com/account/support">Open a support request</a> · {eyebrow==="RETURNS" && <a href="https://app.quincestone.com/account/orders/returns">Return status</a>} <a href="https://app.quincestone.com/account/orders">View orders</a> · <Link href="/contact">Contact Shop</Link> · <Link href="/products">Browse products</Link></section>;
}

function OrderReturn() {
  return <section className="shop-status-page"><p className="eyebrow">CHECKOUT</p><h1>Check your payment status.</h1><p>Returning here does not confirm payment. Check your orders or contact support before trying again.</p><a className="action" href="https://app.quincestone.com/account/orders">View orders in Account</a> · <Link href="/support">Get help</Link></section>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const path = (await params).slug ?? [];
  if (path[0] === "product" && path[1]) return { title: "Product", alternates: { canonical: `/product/${path[1]}` } };
  const department = path.length === 1 && normalizeDepartment(path[0]);
  if (department) return { title: departmentLabel(department), alternates: { canonical: `/${department}` } };
  const titles: Record<string, string> = { sourcing:"Request a quote",contact:"Contact Shop",saved:"Saved on device",compare:"Compare",shipping:"Shipping",returns:"Returns",support:"Support",checkout:"Checkout",search: "Search", bag: "Bag", products: "Products" };
  return path[0] ? { title: Object.hasOwn(titles, path[0]) ? titles[path[0]] : "Shop", alternates: { canonical: `/${path.join("/")}` } } : {};
}

export default async function ShopPage({ params,searchParams }: PageProps) {
  const path = (await params).slug ?? [];
  if(path[0]==="sourcing"){
    const item=(await searchParams).item;
    const initialItem=typeof item==="string"?item.slice(0,160):"";
    return <ShopEnquiry key={"sourcing:"+initialItem} bulk initialItem={initialItem}/>;
  }
  if(path[0]==="contact") return <ShopEnquiry key="contact"/>;
  if (!path.length) return <ShopHomeEditorial />;
  if (path[0] === "products" && path[1]) redirect(`/product/${encodeURIComponent(path[1])}`);
  if (path[0] === "shop" && path[1] === "product" && path[2]) redirect(`/product/${path[2]}`);
  if (path[0] === "account") redirect("https://app.quincestone.com/account");
  if (path[0] === "shop") redirect("/");
  if (path[0] === "cart") redirect("/bag");
  const department = path.length === 1 && normalizeDepartment(path[0]);
  if (department) {
    if (path[0] !== department) redirect(`/${department}`);
    return <ShopEliteCollection key={department} collection={department} />;
  }
  if (Object.hasOwn(collectionRoutes, path[0])) return <ShopEliteCollection collection={collectionRoutes[path[0]]} />;
  if (path[0] === "field-notes") return <ShopFieldNotesPage />;
  if (path[0] === "product" && path[1]) return <ShopEliteProduct key={path[1]} slug={path[1]} />;
  if (path[0] === "saved") return <ShopEliteCollection saved />;
  if (path[0] === "search") return <ShopEliteSearch />;
  if (path[0] === "compare"){
    const product=(await searchParams).product;
    const initialId=typeof product==="string"?product.slice(0,100):"";
    return <ShopEliteCompare key={initialId} initialId={initialId}/>;
  }
  if (path[0] === "bag" || path[0] === "checkout") return <ShopBag />;
  if (path[0] === "order" && path[1]) {
    const query=await searchParams;
    if (query.session_id && /^[1-9]\d{0,14}$/.test(path[1])) redirect("/order/"+path[1]);
    return <OrderReceipt reference={path[1]} failed={query.request==="check"}><OrderReturn /></OrderReceipt>;
  }
  if (path[0] === "standard") return <ShopStandardPage />;
  if (path[0] === "shipping") return <TruthPage eyebrow="SHIPPING" title="Shipping and delivery" text="Check your product’s delivery details. If a delivery date or cost is missing, contact us before ordering. For tracking enquiries, include your order reference." />;
  if (path[0] === "returns") return <TruthPage eyebrow="RETURNS" title="Request a return" text="Check the terms for your item. Contact us with the order reference, item and reason for return. Wait for instructions before sending anything back." />;
  if (path[0] === "support") return <TruthPage eyebrow="SUPPORT" title="How can we help?" text="For a missing delivery, payment question or damaged item, include your order reference and a short description. Leave out payment details." />;
  return <TruthPage eyebrow="404 / SHOP" title="Page not found." text="Return to Shop to continue browsing published products." />;
}
