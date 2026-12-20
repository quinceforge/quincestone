"use client";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ShopLink as Link, ShopNavLink as NavLink } from "../lib/navigation";
import { departments } from "../lib/departments";
import { readCart } from "../lib/cart";

const account = "https://app.quincestone.com";
const worlds = departments.map(({ id, label }) => [label, `/${id}`] as const);

type IconName = "search" | "profile" | "bag" | "menu" | "close" | "chevron" | "message" | "arrow";
function Glyph({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    search: <><circle cx="10.4" cy="10.4" r="6.1"/><path d="m15.1 15.1 4.6 4.6"/></>,
    profile: <><circle cx="12" cy="8" r="3.35"/><path d="M4.4 20v-1.2a7.6 7.6 0 0 1 15.2 0V20"/></>,
    bag: <><path d="M4.7 8.4h14.6l1.05 12H3.65l1.05-12Z" strokeLinejoin="round"/><path d="M8.5 9V6.7a3.5 3.5 0 0 1 7 0V9"/></>,
    menu: <><path d="M4 7h16M4 12h12M4 17h16"/></>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    chevron: <path d="m9 6 6 6-6 6"/>,
    message: <path d="M20.5 11.4a8.5 8.5 0 0 1-8.5 8.1c-1.1 0-2.1-.15-3.1-.5L4 20.5l1.3-4.9A8 8 0 0 1 3.5 11.4 8.5 8.5 0 0 1 12 3.3a8.5 8.5 0 0 1 8.5 8.1Z"/>,
    arrow: <path d="M4.5 12h14m-5.2-5.2 5.2 5.2-5.2 5.2"/>,
  };
  return <svg className="qs-shop-glyph" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

function Lockup() {
  return <span className="qs-lockup"><QuincestoneWordmark className="shop-wordmark" /><i>SHOP</i></span>;
}

type FooterLink = { label: string; href: string; external?: boolean };
const footerGroups: { title: string; links: FooterLink[] }[] = [
  { title:"Explore", links:[{label:"All products",href:"/products"},...worlds.map(([label,href])=>({label,href})),{label:"Compare products",href:"/compare"}] },
  { title:"Your account", links:[{label:"Sign in",href:`${account}/sign-in?next=%2Faccount`,external:true},{label:"Create account",href:`${account}/sign-up?next=%2Faccount`,external:true},{label:"Orders",href:`${account}/account/orders`,external:true},{label:"Saved",href:`${account}/account/saved`,external:true}] },
  { title:"Shopping help", links:[{label:"Shipping",href:"/shipping"},{label:"Returns",href:"/returns"},{label:"Support",href:"/support"},{label:"How we choose",href:"/standard"}] },
  { title:"Quincestone", links:[{label:"Company",href:"https://www.quincestone.com",external:true},{label:"Field notes",href:"/field-notes"},{label:"Security",href:"https://www.quincestone.com/security",external:true},{label:"Contact",href:"https://www.quincestone.com/contact",external:true}] },
];
function FooterLinks({ links }: { links: FooterLink[] }) {
  return <ul>{links.map(({ label,href,external })=><li key={href}>{external ? <a href={href}>{label}</a> : <Link to={href}>{label}</Link>}</li>)}</ul>;
}

export function ShopLayout({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bagCount, setBagCount] = useState(0);
  const accountRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const sync = () => setBagCount(readCart().reduce((count,item)=>count+item.quantity,0));
    sync();
    window.addEventListener("qs-cart-change",sync);
    window.addEventListener("storage",sync);
    return () => {
      window.removeEventListener("qs-cart-change",sync);
      window.removeEventListener("storage",sync);
    };
  }, []);

  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape" && (menu || accountOpen)) {
        setMenu(false);
        setAccountOpen(false);
        (accountOpen ? accountRef : menuRef).current?.focus();
      }
    }
    function outside(event: PointerEvent) {
      if (headerRef.current && event.target instanceof Node && !headerRef.current.contains(event.target)) {
        setMenu(false);
        setAccountOpen(false);
      }
    }
    const media=window.matchMedia("(max-width: 1000px)");
    const onViewportChange=()=>{setMenu(false);setAccountOpen(false);};
    window.addEventListener("keydown",dismiss);
    window.addEventListener("pointerdown",outside);
    media.addEventListener("change",onViewportChange);
    return () => {
      window.removeEventListener("keydown",dismiss);
      window.removeEventListener("pointerdown",outside);
      media.removeEventListener("change",onViewportChange);
    };
  }, [menu,accountOpen]);

  const closePanels = () => {setMenu(false);setAccountOpen(false);};

  return <div className="shop-shell">
    <a className="skip-link" href="#shop-content">Skip to products</a>
    <header className="qs-shop-header" ref={headerRef}>
      <Link to="/" aria-label="Quincestone Shop home" onClick={closePanels}><Lockup /></Link>
      <nav aria-label="Shop departments"><NavLink to="/products" onClick={closePanels}>Shop</NavLink>{worlds.map(([name, path]) => <NavLink key={name} to={path} onClick={closePanels}>{name}</NavLink>)}</nav>
      <div className="qs-shop-utilities" role="group" aria-label="Shopping controls">
        <NavLink to="/search" aria-label="Search" title="Search" onClick={closePanels}><Glyph name="search"/></NavLink>
        <button ref={accountRef} className="qs-shop-account-button" type="button" aria-label="Account" title="Account" aria-expanded={accountOpen} aria-controls="shop-account-menu" onClick={() => {setMenu(false);setAccountOpen(value => !value);}}><Glyph name="profile"/></button>
        <NavLink to="/bag" className="qs-shop-bag-control" aria-label={bagCount ? `Bag, ${bagCount} ${bagCount===1?"item":"items"}` : "Bag"} title="Bag" onClick={closePanels}><Glyph name="bag"/>{bagCount>0&&<span className="qs-shop-bag-count" aria-hidden="true">{bagCount}</span>}</NavLink>
        <button ref={menuRef} className="qs-shop-menu-button" type="button" aria-label="Menu" title={menu?"Close menu":"Menu"} aria-expanded={menu} aria-controls="shop-mobile-menu" onClick={() => {setAccountOpen(false);setMenu(value => !value);}}><Glyph name={menu?"close":"menu"}/></button>
      </div>
      <aside id="shop-account-menu" hidden={!accountOpen} className="qs-account-menu" aria-label="Your Quincestone">
        <h2>Your account</h2><p>Manage orders, saved items and personal details.</p>
        <a className="button" href={`${account}/sign-in?next=%2Faccount`}>Sign in</a><a className="qs-account-create" href={`${account}/sign-up?next=%2Faccount`}>Create account</a>
        <div className="qs-account-links"><a href={`${account}/account/orders`}>Orders <Glyph name="chevron"/></a><a href={`${account}/account/saved`}>Saved <Glyph name="chevron"/></a><a href={`${account}/account/addresses`}>Addresses <Glyph name="chevron"/></a><a href={`${account}/account/profile`}>Profile <Glyph name="chevron"/></a><a href="https://app.quincestone.com/account/businesses">Businesses</a></div>
      </aside>
      <nav id="shop-mobile-menu" className="qs-shop-mobile" aria-label="Mobile shop navigation" data-open={menu}>
        <div className="qs-mobile-primary">
          <NavLink to="/products" onClick={closePanels}>All products <Glyph name="chevron"/></NavLink>{worlds.map(([name,path])=><NavLink key={name} to={path} onClick={closePanels}>{name}<Glyph name="chevron"/></NavLink>)}
        </div>
        <div className="qs-mobile-secondary">
          <NavLink to="/compare" onClick={closePanels}>Compare products</NavLink>
          <NavLink to="/standard" onClick={closePanels}>How we choose</NavLink>
          <NavLink to="/support" onClick={closePanels}>Shopping help</NavLink>
          <a href="https://www.quincestone.com" onClick={closePanels}>About Quincestone</a>
        </div>
      </nav>
    </header>
    <main id="shop-content">{children}</main>
    <footer className="qs-shop-footer">
      <div className="qs-shop-footer-help">
        <div><h2>Need a hand?</h2><p>Find answers about products, orders, delivery and returns.</p></div>
        <div className="qs-shop-footer-help-actions"><Link to="/support">Shopping help <Glyph name="arrow"/></Link><a href="https://www.quincestone.com/contact"><Glyph name="message"/> Contact Quincestone</a></div>
      </div>
      <div className="qs-shop-footer-directory">
        <Link to="/" aria-label="Quincestone Shop home"><Lockup/></Link>
        <nav className="qs-shop-footer-desktop" aria-label="Shop footer">{footerGroups.map(({title,links})=><section key={title}><h3>{title}</h3><FooterLinks links={links}/></section>)}</nav>
        <nav className="qs-shop-footer-mobile" aria-label="Shop footer">{footerGroups.map(({title,links})=><details key={title}><summary>{title}<Glyph name="chevron"/></summary><FooterLinks links={links}/></details>)}</nav>
      </div>
      <div className="qs-shop-footer-legal"><small>© Quincestone. All rights reserved.</small><div><a href="https://www.quincestone.com/privacy">Privacy</a><a href="https://www.quincestone.com/terms">Terms</a><a href="https://www.quincestone.com/cookies">Cookies</a></div></div>
    </footer>
  </div>;
}
