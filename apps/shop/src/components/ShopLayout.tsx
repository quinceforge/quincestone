"use client";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";

import { readBag } from "../views/ShopElite";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { departments } from "../lib/departments";
import { ShopLink as Link, ShopNavLink as NavLink } from "../lib/navigation";

const account = "https://app.quincestone.com";
const worlds = departments.map(({ label, id }) => [label, `/${id}`] as const);

function Lockup() {
  return <span className="qs-lockup"><QuincestoneWordmark className="shop-wordmark" /><i>SHOP</i></span>;
}

export function ShopLayout({ children }: { children: ReactNode }) {
  const footerNav=useRef<HTMLElement>(null);
  useEffect(()=>{
    const wide=matchMedia("(min-width: 761px)");
    function sync(){footerNav.current?.querySelectorAll("details").forEach(group=>{group.open=wide.matches;});}
    sync();wide.addEventListener("change",sync);
    return ()=>wide.removeEventListener("change",sync);
  },[]);
  const menu=useRef<HTMLDialogElement>(null);
  const [count,set]=useState(0);
  const path=usePathname();
  useEffect(()=>{menu.current?.close();},[path]);
  useEffect(()=>{
    function sync(){try{set(readBag().reduce((n,x)=>n+x.quantity,0));}catch{set(0);}}
    sync();
    window.addEventListener("qs-cart-change",sync);
    window.addEventListener("storage",sync);
    window.addEventListener("pageshow",sync);
    return ()=>{window.removeEventListener("qs-cart-change",sync);window.removeEventListener("storage",sync);window.removeEventListener("pageshow",sync);};
  },[]);
  return <div className="store">
    <a className="skip" href="#shop-content">Skip to content</a>
    <header><Link to="/" aria-label="Quincestone Shop home"><Lockup/></Link>
      <nav aria-label="Departments"><NavLink to="/products">Shop</NavLink>{worlds.map(([name,to])=><NavLink key={name} to={to}>{name}</NavLink>)}</nav>
      <Link to="/search" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg></Link>
      <Link to="/bag" aria-label={"Bag, "+count+" items"}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3"/></svg>{count||null}</Link>
      <button aria-haspopup="dialog" onClick={()=>menu.current?.showModal()} aria-label="Menu"><svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth="1.6"><path d="M1 7h20M1 15h20"/></svg></button>
    </header>
    <dialog aria-label="Shop menu" ref={menu}>
      <div className="menuTop"><Lockup/><button aria-label="Close menu" onClick={()=>menu.current?.close()}>×</button></div>
      <nav aria-label="Shop navigation" onClick={e=>{if((e.target as Element).closest("a"))menu.current?.close();}}>
        <Link className="menuAll" to="/products">All products <span aria-hidden="true">→</span></Link>
        <div className="menuDepartments">{worlds.map(([name,to])=><Link key={name} to={to}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/editorial"+to+".webp"} alt="" width="42" height="42"/>{name}</Link>)}<Link to="/search"><svg aria-hidden="true" width="42" height="42" viewBox="0 0 42 42" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="18" cy="18" r="8"/><path d="M24 24L32 32"/></svg>Search</Link></div>
        <div className="menuTools"><Link to="/saved">Saved on device</Link><Link to="/compare">Compare</Link></div>
        <details><summary>Account</summary>
          <a href={account+"/account"}>Overview</a><a href={account+"/account/orders"}>Orders</a>
          <a href={account+"/account/addresses"}>Addresses</a><a href={account+"/account/profile"}>Profile</a>
          <a href="https://app.quincestone.com/account/businesses">Businesses</a>
        </details>
        <details><summary>Help</summary><Link to="/support">Shop support</Link><Link to="/shipping">Shipping</Link><Link to="/returns">Returns</Link><Link to="/contact">Contact Shop</Link></details>
        <Link className="menuQuote" to="/sourcing">Request a quote <span aria-hidden="true">→</span></Link>
      </nav>
    </dialog>
    <main id="shop-content">{children}</main>
    <footer className="qs-shop-footer"><div><Lockup /></div><nav ref={footerNav} aria-label="Shop footer"><details><summary>Shop</summary><Link to="/products">All products</Link><Link to="/saved">Saved on device</Link><Link to="/sourcing">Request a quote</Link><Link to="/standard">How we choose</Link></details><details><summary>Account</summary><a href={`${account}/sign-in?next=%2Faccount`}>Sign in</a><a href={`${account}/sign-up?next=%2Faccount`}>Create account</a><a href={`${account}/account/orders`}>Orders</a><a href={`${account}/account/saved`}>Account saves</a></details><details><summary>Help</summary><Link to="/shipping">Shipping</Link><Link to="/returns">Returns</Link><Link to="/support">Support</Link></details><details><summary>Quincestone</summary><a href="https://www.quincestone.com">Company</a><a href="https://www.quincestone.com/security">Security</a><Link to="/contact">Contact Shop</Link></details></nav><small>© Quincestone</small></footer>
  </div>;
}
