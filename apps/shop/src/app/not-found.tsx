import Link from "next/link";

export default function NotFound() {
  return <section className="shop-status-page"><p className="eyebrow">SHOP</p><h1>This route is outside the product house.</h1><p>Return to Shop to continue browsing published products.</p><Link className="button" href="/">Return to Shop</Link></section>;
}
