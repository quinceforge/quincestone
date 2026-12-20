import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { ShopHomeEditorial, ShopStandardPage, ShopFieldNotesPage } from "../../views/ShopEditorialPages";
import { ShopEliteCollection, ShopEliteProduct, ShopEliteSearch, ShopEliteCompare } from "../../views/ShopElite";
import { ShopCartExperience } from "../../views/ShopExperience";

type PageProps = { params: Promise<{ slug?: string[] }> };

const collectionRoutes: Record<string, string | undefined> = {
  discover: undefined,
  featured: undefined,
  new: undefined,
  collections: undefined,
  products: "products",
  travel: "travel",
  drive: "drive",
  pet: "pet",
  home: "home",
  work: "work",
};

function TruthPage({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children?: ReactNode }) {
  return <section className="shop-status-page"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{text}</p>{children}</section>;
}

function OrderReturn() {
  return <section className="shop-status-page"><p className="eyebrow">ORDER RECEIVED</p><h1>Payment confirmation is being reconciled.</h1><p>A browser return is not payment proof. Your order will appear in Account only after the provider result is verified.</p><a className="button" href="https://app.quincestone.com/account/orders">View orders in Account</a></section>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const path = (await params).slug ?? [];
  if (path[0] === "product" && path[1]) return { title: "Product", alternates: { canonical: `/product/${path[1]}` } };
  if (path[0] === "companion") return {title:"Pet",alternates:{canonical:"/pet"}};
  if (path[0] === "home-outdoor") return {title:"Home",alternates:{canonical:"/home"}};
  const titles: Record<string, string> = { search: "Search", bag: "Bag", products: "Products", travel: "Travel", drive: "Drive", pet: "Pet", home: "Home", work: "Work" };
  return path[0] ? { title: Object.hasOwn(titles,path[0]) ? titles[path[0]] : "Shop", alternates: { canonical: `/${path.join("/")}` } } : {};
}

export default async function ShopPage({ params }: PageProps) {
  const path = (await params).slug ?? [];
  if (!path.length) return <ShopHomeEditorial />;
  if (path.length === 3 && path[0] === "shop" && path[1] === "product" && path[2]) redirect(`/product/${path[2]}`);
  if (path.length === 1 && path[0] === "shop") redirect("/");
  if (path.length === 1 && path[0] === "account") redirect("https://app.quincestone.com/account");
  if (path.length > 1 && !(path.length === 2 && (path[0] === "product" || path[0] === "order"))) notFound();
  if (path[0] === "cart") redirect("/bag");
  if (path[0] === "companion") redirect("/pet");
  if (path[0] === "home-outdoor") redirect("/home");
  if (Object.hasOwn(collectionRoutes,path[0])) return <ShopEliteCollection collection={collectionRoutes[path[0]]} />;
  if (path[0] === "field-notes") return <ShopFieldNotesPage />;
  if (path[0] === "product" && path[1]) return <ShopEliteProduct slug={path[1]} />;
  if (path[0] === "search") return <ShopEliteSearch />;
  if (path[0] === "compare") return <ShopEliteCompare />;
  if (path[0] === "bag" || path[0] === "checkout") return <ShopCartExperience />;
  if (path[0] === "order" && path[1]) return <OrderReturn />;
  if (path[0] === "standard") return <ShopStandardPage />;
  if (path[0] === "shipping") return <TruthPage eyebrow="SHIPPING" title="Delivery should be evidence-led." text="Delivery locations, charges and estimated timing depend on each published product and confirmed fulfillment option. Review the available details before purchase."><a className="button" href="https://app.quincestone.com/account/orders">View existing orders</a></TruthPage>;
  if (path[0] === "returns") return <TruthPage eyebrow="RETURNS" title="A clear return path is part of the product." text="The applicable return terms depend on the published product and its order policy. Sign in to view your order and available return options."><a className="button" href="https://app.quincestone.com/account/orders/returns">View return options</a></TruthPage>;
  if (path[0] === "support") return <TruthPage eyebrow="SUPPORT" title="Help stays close to the transaction." text="Use Personal to find your order and its support context, or contact Quincestone for a general enquiry."><a className="button" href="https://app.quincestone.com/account/support">Account support</a><p><a href="https://www.quincestone.com/contact">Contact Quincestone</a></p></TruthPage>;
  notFound();
}
