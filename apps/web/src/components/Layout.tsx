import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "../marketing.css";
import "../p2-interaction.css";
import "../web-reconciliation.css";
import "../footer-mobile-architecture.css";
import { CorporateFooter } from "./CorporateFooter";
import { activateMobileNavigation } from "../lib/mobile-navigation";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";

type Item={label:string;to:string;description:string;external?:boolean};
const searchItems:Item[]=[
  {label:"Platform",to:"/platform",description:"The Quincestone operating model."},
  {label:"Edge",to:"/edge",description:"Governed intelligence with an authority boundary."},
  {label:"Business",to:"/business",description:"Business operating systems and authorized work."},
  {label:"Commerce",to:"/commerce",description:"Demand-led product and commerce systems."},
  {label:"About",to:"/about",description:"Why Quincestone exists and how it operates."},
  {label:"Security",to:"/security",description:"Security and operating boundaries."}
];

const platform:Item[]=[
  {label:"Understand demand",to:"/discover",description:"See what people need before choosing the system."},
  {label:"Build the experience",to:"/build",description:"Turn understanding into a useful customer path."},
  {label:"Operate the work",to:"/operate",description:"Route qualified demand through governed operations."},
  {label:"Learn from outcomes",to:"/scale",description:"Connect action to evidence and improve."}
];

function SearchIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg>}
function Menu({items,close}:{items:Item[];close:()=>void}){return <div className="nav-popover qs-mega" aria-label="Platform destinations">{items.map(item=>item.external?<a key={item.label} href={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></a>:<NavLink key={item.label} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></NavLink>)}</div>}

export function Layout(){
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); if(document.activeElement?.closest("#mobile-panel"))document.getElementById("content")?.focus({preventScroll:true}); }, [pathname]);
  const[open,setOpen]=useState<string|null>(null);
  const[mobile,setMobile]=useState(false);
  const[searchQuery,setSearchQuery]=useState("");
  const mobileButtonRef=useRef<ComponentRef<"button">>(null);
  const mobilePanelRef=useRef<ComponentRef<"div">>(null);
  const platformButtonRef=useRef<ComponentRef<"button">>(null);
  const searchButtonRef=useRef<ComponentRef<"button">>(null);
  const searchResults=searchItems.filter(item=>!searchQuery.trim()||`${item.label} ${item.description}`.toLowerCase().includes(searchQuery.toLowerCase()));
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(open==="search")searchButtonRef.current?.focus();if(open==="platform")platformButtonRef.current?.focus();if(mobile)mobileButtonRef.current?.focus();setOpen(null);setMobile(false)}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[open,mobile]);
  useEffect(() => {
    if (!mobile) return;
    const shell = mobilePanelRef.current?.closest<HTMLElement>(".site-shell");
    const header = mobilePanelRef.current?.closest<HTMLElement>("header");
    const panel = mobilePanelRef.current;
    if (!shell || !header || !panel) return;
    const release = activateMobileNavigation(shell, header, panel);
    const resize = () => { if (window.innerWidth > 1100) setMobile(false); };
    window.addEventListener("resize", resize);
    return () => { release(); window.removeEventListener("resize", resize); };
  }, [mobile]);
  const close=()=>{setOpen(null);setMobile(false)};
  return <div className="site-shell corporate-shell">
    <a className="skip-link" href="#content">Skip to content</a>
    <header className="marketing-header">
      <Link className="brand" to="/" aria-label="Quincestone home" onClick={close}><QuincestoneWordmark className="master-wordmark" /></Link>
      <nav className="marketing-nav" aria-label="Primary navigation">
        <div className="nav-group" data-open={open==="platform"}><button ref={platformButtonRef} className="nav-trigger" aria-expanded={open==="platform"} onClick={()=>setOpen(open==="platform"?null:"platform")}>Platform</button>{open==="platform"&&<Menu items={platform} close={close}/>}</div>
        <NavLink to="/edge">Edge</NavLink>
        <NavLink to="/business">Business</NavLink>
        <NavLink to="/commerce">Commerce</NavLink>
        <NavLink to="/deal">Deals</NavLink>
      </nav>
      <div className="marketing-actions header-utilities">
        <div className="header-search"><button ref={searchButtonRef} className="header-icon" type="button" aria-label="Search" aria-expanded={open==="search"} aria-controls="corporate-search" onClick={()=>setOpen(open==="search"?null:"search")}><SearchIcon/></button>{open==="search"&&<div id="corporate-search" className="search-popover"><label htmlFor="site-search">Search Quincestone</label><input id="site-search" autoFocus value={searchQuery} onChange={(event)=>setSearchQuery(event.target.value)} placeholder="Platform, Edge, Business…" /> <div>{searchResults.map(item=><NavLink key={item.label} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></NavLink>)}</div>{searchResults.length===0&&<p role="status">No destinations found. Try Platform, Edge, or Business.</p>}</div>}</div>
        <Link className="header-signup" to="/contact" onClick={close}>Contact</Link>
      </div>
      <button ref={mobileButtonRef} className="marketing-menu" aria-label={mobile?"Close menu":"Open menu"} aria-expanded={mobile} aria-controls="mobile-panel" onClick={()=>setMobile(v=>!v)}><span/></button>
      <div ref={mobilePanelRef} id="mobile-panel" className="mobile-panel" data-open={mobile} aria-hidden={!mobile}>
        <div className="qs-menu-group" role="group" aria-label="Products">
          <p>Products</p>
          <NavLink to="/business" onClick={close}>Business</NavLink>
          <NavLink to="/edge" onClick={close}>Edge</NavLink>
          <NavLink to="/commerce" onClick={close}>Commerce</NavLink>
          <NavLink to="/deal" onClick={close}>Deals</NavLink>
          <a href="https://shop.quincestone.com">Visit Shop</a>
        </div>
        <div className="qs-menu-group" role="group" aria-label="Company and platform">
          <p>Company and platform</p>
          <NavLink to="/platform" onClick={close}>Platform</NavLink>
          <NavLink to="/about" onClick={close}>Company</NavLink>
          <NavLink to="/security" onClick={close}>Security</NavLink>
          <NavLink to="/research" onClick={close}>Research</NavLink>
        </div>
        <div className="qs-menu-destinations">
          <NavLink to="/contact" onClick={close}>Contact</NavLink>
          <a href="https://app.quincestone.com">Open Quincestone App</a>
        </div>
      </div>
    </header>
    <main id="content" tabIndex={-1} onKeyDown={(event)=>{const tab=(event.target as HTMLElement).closest<ComponentRef<"button">>('button[role="tab"]');if(!tab||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(event.key))return;const tabs=Array.from(tab.parentElement?.querySelectorAll<ComponentRef<"button">>('button[role="tab"]')??[]);const index=tabs.indexOf(tab);const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(["ArrowLeft","ArrowUp"].includes(event.key)?-1:1)+tabs.length)%tabs.length;event.preventDefault();tabs[next]?.focus();tabs[next]?.click();}}><Outlet/></main>
    <CorporateFooter/>
  </div>
}
