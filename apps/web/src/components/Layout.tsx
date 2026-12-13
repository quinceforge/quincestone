import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "../marketing.css";
import "../p2-interaction.css";
import "../web-reconciliation.css";
import { CorporateFooter } from "./CorporateFooter";
import { QuincestoneWordmark } from "../../../../packages/ui/src/brand-signature";
import { destinations, ecosystem } from "../lib/destinations";

type Item = { label: string; to: string; description: string };

const company: Item[] = [
  { label: "About Quincestone", to: "/about", description: "Identity, mission, vision and operating philosophy." },
  { label: "Trust and security", to: "/trust", description: "How we protect identity, data and payments." },
  { label: "Research", to: "/research", description: "Reviewed thinking on commerce and systems." },
  { label: "Careers", to: "/careers", description: "Working at Quincestone." },
  { label: "Contact and partnerships", to: "/contact", description: "Reach the right team." },
];

const searchItems: Item[] = [
  { label: "Ecosystem", to: "/ecosystem", description: "How Shop, Deals, Business OS, Account and Edge fit together." },
  { label: "For businesses", to: "/business", description: "Services, onboarding and the Business OS workspace." },
  { label: "For customers", to: "/customers", description: "Shopping, deals and your Quincestone Account." },
  ...company,
  { label: "Edge", to: "/edge", description: "Governed intelligence with an authority boundary." },
  { label: "Commerce", to: "/commerce", description: "How Quincestone approaches commerce." },
  { label: "Deals", to: "/deal", description: "Negotiated commerce, clearly structured." },
  { label: "Business assessment", to: "/assessment", description: "Find where value is being lost." },
  { label: "Legal", to: "/legal", description: "Privacy, terms, cookies and security policies." },
];

const menuProducts = ecosystem.filter((product) => product.key !== "admin");

function SearchIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 5 5" /></svg>; }

export function Layout() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState<"ecosystem" | "company" | "search" | null>(null);
  const [mobile, setMobile] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const headerRef = useRef<ComponentRef<"header">>(null);
  const mobileButtonRef = useRef<ComponentRef<"button">>(null);
  const mobilePanelRef = useRef<ComponentRef<"div">>(null);
  const triggerRefs = useRef<Record<string, ComponentRef<"button"> | null>>({});
  const searchResults = searchItems.filter((item) => !searchQuery.trim() || `${item.label} ${item.description}`.toLowerCase().includes(searchQuery.toLowerCase()));

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (document.activeElement?.closest("#mobile-panel")) document.getElementById("content")?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (open) triggerRefs.current[open]?.focus();
      if (mobile) mobileButtonRef.current?.focus();
      setOpen(null); setMobile(false);
    };
    const onPointer = (event: MouseEvent) => { if (open && !headerRef.current?.contains(event.target as Node)) setOpen(null); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onPointer); };
  }, [open, mobile]);

  useEffect(() => {
    if (!mobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobilePanelRef.current?.querySelector<ComponentRef<"a">>("a")?.focus();
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const controls = [mobileButtonRef.current, ...Array.from(mobilePanelRef.current?.querySelectorAll<ComponentRef<"a">>("a") ?? [])].filter((node): node is ComponentRef<"button"> | ComponentRef<"a"> => !!node);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const resize = () => { if (window.innerWidth > 1100) setMobile(false); };
    window.addEventListener("keydown", trap); window.addEventListener("resize", resize);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", trap); window.removeEventListener("resize", resize); };
  }, [mobile]);

  const close = () => { setOpen(null); setMobile(false); };
  const toggle = (panel: "ecosystem" | "company" | "search") => setOpen(open === panel ? null : panel);
  const trigger = (panel: "ecosystem" | "company", label: string) => <button ref={(node) => { triggerRefs.current[panel] = node; }} type="button" className="cx-nav__trigger" aria-expanded={open === panel} aria-controls={`nav-${panel}`} onClick={() => toggle(panel)}>{label}<span aria-hidden="true" /></button>;

  return <div className="site-shell cx-shell">
    <a className="skip-link" href="#content">Skip to content</a>
    <header ref={headerRef} className="cx-header" data-open={open !== null || mobile}>
      <div className="cx-header__inner">
        <Link className="cx-header__brand" to="/" aria-label="Quincestone home" onClick={close}><QuincestoneWordmark /></Link>
        <nav className="cx-nav" aria-label="Primary navigation">
          <div className="cx-nav__group">
            {trigger("ecosystem", "Ecosystem")}
            {open === "ecosystem" && <div id="nav-ecosystem" className="cx-mega">
              <div className="cx-mega__grid">
                {menuProducts.map((product) => product.external
                  ? <a key={product.key} href={product.href} onClick={close}><strong>{product.short}<span aria-hidden="true">↗</span></strong><small>{product.role}</small><em>{product.host}</em></a>
                  : <Link key={product.key} to={product.href} onClick={close}><strong>{product.short}</strong><small>{product.role}</small><em>{product.host}</em></Link>)}
              </div>
              <Link className="cx-mega__foot" to="/ecosystem" onClick={close}>See how the ecosystem fits together <span aria-hidden="true">→</span></Link>
            </div>}
          </div>
          <NavLink to="/business" onClick={close}>For businesses</NavLink>
          <NavLink to="/customers" onClick={close}>For customers</NavLink>
          <NavLink to="/trust" onClick={close}>Trust</NavLink>
          <div className="cx-nav__group">
            {trigger("company", "Company")}
            {open === "company" && <div id="nav-company" className="cx-mega cx-mega--narrow">
              {company.map((item) => <Link key={item.to} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></Link>)}
            </div>}
          </div>
        </nav>
        <div className="cx-header__actions">
          <div className="cx-search">
            <button ref={(node) => { triggerRefs.current.search = node; }} className="cx-iconbtn" type="button" aria-label="Search" aria-expanded={open === "search"} aria-controls="corporate-search" onClick={() => toggle("search")}><SearchIcon /></button>
            {open === "search" && <div id="corporate-search" className="cx-mega cx-mega--search">
              <label htmlFor="site-search">Search Quincestone</label>
              <input id="site-search" autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Ecosystem, businesses, trust…" />
              <div>{searchResults.map((item) => <Link key={item.to} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></Link>)}</div>
              {searchResults.length === 0 && <p role="status">No destinations found. Try Ecosystem, Business or Trust.</p>}
            </div>}
          </div>
          <a className="cx-header__signin" href={destinations.accountSignIn}>Sign in</a>
          <a className="cx-btn cx-btn--primary cx-btn--sm" href={destinations.shop}>Shop<span className="cx-arrow" aria-hidden="true">↗</span></a>
        </div>
        <button ref={mobileButtonRef} type="button" className="cx-menubtn" aria-label={mobile ? "Close menu" : "Open menu"} aria-expanded={mobile} aria-controls="mobile-panel" onClick={() => { setOpen(null); setMobile((value) => !value); }}><span /></button>
      </div>
      <div ref={mobilePanelRef} id="mobile-panel" className="cx-mobile" data-open={mobile} aria-hidden={!mobile}>
        <p className="cx-label">Ecosystem</p>
        <NavLink to="/ecosystem" onClick={close}>Overview</NavLink>
        {menuProducts.map((product) => product.external
          ? <a key={product.key} href={product.href}>{product.short} <span aria-hidden="true">↗</span></a>
          : <NavLink key={product.key} to={product.href} onClick={close}>{product.short}</NavLink>)}
        <p className="cx-label">Explore</p>
        <NavLink to="/business" onClick={close}>For businesses</NavLink>
        <NavLink to="/customers" onClick={close}>For customers</NavLink>
        <p className="cx-label">Company</p>
        {company.map((item) => <NavLink key={item.to} to={item.to} onClick={close}>{item.label}</NavLink>)}
        <div className="cx-mobile__actions">
          <a className="cx-btn cx-btn--primary" href={destinations.shop}>Visit the Shop</a>
          <a className="cx-btn cx-btn--secondary" href={destinations.accountSignIn}>Sign in</a>
        </div>
      </div>
    </header>
    <main id="content" tabIndex={-1} onKeyDown={(event) => { const tab = (event.target as HTMLElement).closest<ComponentRef<"button">>('button[role="tab"]'); if (!tab || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return; const tabs = Array.from(tab.parentElement?.querySelectorAll<ComponentRef<"button">>('button[role="tab"]') ?? []); const index = tabs.indexOf(tab); const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1) + tabs.length) % tabs.length; event.preventDefault(); tabs[next]?.focus(); tabs[next]?.click(); }}><Outlet /></main>
    <CorporateFooter />
  </div>;
}
