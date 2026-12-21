import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "../marketing.css";
import "../p2-interaction.css";
import "../web-reconciliation.css";
import "../footer-mobile-architecture.css";
import { CorporateFooter } from "./CorporateFooter";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";
import { activateMobileNavigation } from "../lib/mobile-navigation";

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

const solutions:Item[]=[
 {label:"Digital experiences",to:"/build",description:"Build better customer journeys."},
 {label:"Business operations",to:"/operate",description:"Connect work to outcomes."},
 {label:"Commerce",to:"/commerce",description:"Develop demand-led commerce."},
 {label:"Governed intelligence",to:"/edge",description:"Connect intelligence to authorized action."}
];
const products:Item[]=[
 {label:"Commerce",to:"/commerce",description:"Connected commerce."},
 {label:"Shop",to:"https://shop.quincestone.com",description:"Discover products.",external:true},
 {label:"Business",to:"/business",description:"Business operating systems."},
 {label:"Edge",to:"/edge",description:"Governed intelligence."},
 {label:"Deals",to:"/deal",description:"Negotiated commerce."}
];
const navigation:{label:string;items:Item[]}[]=[
 {label:"Platform",items:[{label:"Overview",to:"/platform",description:"The operating model."},...platform]},
 {label:"Products",items:products},
 {label:"Solutions",items:solutions},
 {label:"Explore",items:[{label:"Discover",to:"/discover",description:"Understand demand."},{label:"Build",to:"/build",description:"Build useful experiences."}]},
 {label:"Resources",items:[{label:"Research",to:"/research",description:"Ideas behind better systems."},{label:"Security",to:"/security",description:"Operating boundaries."}]},
 {label:"Company",items:[{label:"About us",to:"/about",description:"Why Quincestone exists."},{label:"Careers",to:"/careers",description:"Career information."},{label:"Contact",to:"/contact",description:"Contact Quincestone."}]}
];
function ProductIcon({label}:{label:string}){const paths:Record<string,string>={Commerce:"M3 12h18M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18",Shop:"M5 8h14l1 13H4L5 8ZM9 8V6a3 3 0 0 1 6 0v2",Business:"M3 7h18v14H3zM8 7V3h8v4M3 13h18",Edge:"M7 7h10v10H7zM9 3v4m6-4v4M9 17v4m6-4v4M3 9h4m-4 6h4m10-6h4m-4 6h4",Deals:"M3 12l8-8h9v9l-8 8zM16 8h.01"};return <svg className="qds-product-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[label]}/></svg>}
function SearchIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg>}
function AccountIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.4"/><path d="M5.7 20c.6-4 2.8-6.1 6.3-6.1s5.7 2.1 6.3 6.1"/></svg>}
function Menu({items,close}:{items:Item[];close:()=>void}){return <div className="nav-popover qs-mega" aria-label="Navigation destinations">{items.map(item=>item.external?<a key={item.label} href={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></a>:<NavLink key={item.label} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></NavLink>)}</div>}

export function Layout(){
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, [pathname]);
  const[open,setOpen]=useState<string|null>(null);
  const[mobile,setMobile]=useState(false);
  const[mobileGroup,setMobileGroup]=useState<string|null>(null);
  const[searchQuery,setSearchQuery]=useState("");
  const shellRef=useRef<ComponentRef<"div">>(null);
  const headerRef=useRef<ComponentRef<"header">>(null);
  const contentRef=useRef<ComponentRef<"main">>(null);
  const focusContentAfterMobileNavigation=useRef(false);
  const previousPathname=useRef(pathname);
  const mobileButtonRef=useRef<ComponentRef<"button">>(null);
  const mobilePanelRef=useRef<ComponentRef<"div">>(null);
  const navButtons=useRef<Record<string,ComponentRef<"button">|null>>({});
  const searchButtonRef=useRef<ComponentRef<"button">>(null);
  const searchResults=Array.from(new Map([...navigation.flatMap(group=>group.items),...searchItems].filter(item=>!item.external).map(item=>[item.to,item])).values()).filter(item=>!searchQuery.trim()||`${item.label} ${item.description}`.toLowerCase().includes(searchQuery.toLowerCase()));
  useLayoutEffect(()=>{
    if(previousPathname.current!==pathname&&mobile){
      focusContentAfterMobileNavigation.current=true;
      setMobile(false);setMobileGroup(null);
    }
    previousPathname.current=pathname;
  },[pathname,mobile]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(open==="search")searchButtonRef.current?.focus();if(open&&open!=="search")navButtons.current[open]?.focus();if(mobile)mobileButtonRef.current?.focus();setOpen(null);setMobile(false)}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[open,mobile]);
  useLayoutEffect(()=>{
    if(!mobile||!shellRef.current||!headerRef.current||!mobilePanelRef.current)return;
    const deactivate=activateMobileNavigation(shellRef.current,headerRef.current,mobilePanelRef.current);
    const resize=()=>{if(window.innerWidth>1100){focusContentAfterMobileNavigation.current=true;setMobile(false);}};
    window.addEventListener("resize",resize);
    return()=>{deactivate();window.removeEventListener("resize",resize);};
  },[mobile]);
  useLayoutEffect(()=>{
    if(!mobile&&focusContentAfterMobileNavigation.current){
      focusContentAfterMobileNavigation.current=false;
      contentRef.current?.focus({preventScroll:true});
    }
  },[mobile,pathname]);
  const close=()=>{if(mobile)focusContentAfterMobileNavigation.current=true;setOpen(null);setMobile(false);setMobileGroup(null)};
  const environment: Record<string,string> = {"platform":"platform","commerce":"commerce","business":"business","edge":"edge","deal":"deal","about":"company","careers":"company","research":"resources","discover":"explore","build":"platform","operate":"business","scale":"explore","industries":"business","process":"platform","intelligence":"edge"};
  const scene = environment[pathname.split("/").filter(Boolean).join("/")] ?? undefined;
  return <div ref={shellRef} className="site-shell corporate-shell" data-qds-environment={scene}>
    <a className="skip-link" href="#content">Skip to content</a>
    <header ref={headerRef} className="marketing-header" data-menu-open={mobile}>
      <Link className="brand" to="/" aria-label="Quincestone home" onClick={close}><QuincestoneWordmark className="master-wordmark" /></Link>
      <nav className="marketing-nav" aria-label="Primary navigation">
        {navigation.map(group=><div key={group.label} className="nav-group" data-open={open===group.label}><button type="button" ref={node=>{navButtons.current[group.label]=node;}} className="nav-trigger" aria-expanded={open===group.label} onClick={()=>setOpen(open===group.label?null:group.label)}>{group.label}</button>{open===group.label&&<Menu items={group.items} close={close}/>}</div>)}
      </nav>
      <div className="marketing-actions header-utilities">
        <div className="header-search"><button ref={searchButtonRef} className="header-icon" type="button" aria-label="Search" aria-expanded={open==="search"} aria-controls="corporate-search" onClick={()=>setOpen(open==="search"?null:"search")}><SearchIcon/></button>{open==="search"&&<div id="corporate-search" className="search-popover"><label htmlFor="site-search">Search Quincestone</label><input id="site-search" autoFocus value={searchQuery} onChange={(event)=>setSearchQuery(event.target.value)} placeholder="Platform, Edge, Business…" /> <div>{searchResults.map(item=><NavLink key={item.label} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></NavLink>)}</div>{searchResults.length===0&&<p role="status">No destinations found. Try Platform, Edge, or Business.</p>}</div>}</div>
        <a className="header-icon" href="https://app.quincestone.com/account" aria-label="Account"><AccountIcon/></a>
        <a className="header-signup" href="https://app.quincestone.com/sign-up">Create account</a>
      </div>
      <a className="qds-mobile-account" href="https://app.quincestone.com/account" aria-label="Account"><AccountIcon/></a>
      <button ref={mobileButtonRef} className="marketing-menu" aria-label={mobile?"Close menu":"Open menu"} aria-expanded={mobile} aria-controls="mobile-panel" onClick={()=>setMobile(v=>!v)}><span/></button>
      <div ref={mobilePanelRef} id="mobile-panel" className="mobile-panel" data-open={mobile} aria-hidden={!mobile}>
        
        {navigation.map(group=><div key={group.label}>
          <button type="button" className="qds-mobile-disclosure" aria-expanded={mobileGroup===group.label} aria-controls={`mobile-group-${group.label}`} onClick={()=>setMobileGroup(mobileGroup===group.label?null:group.label)}>{group.label}<span aria-hidden="true">{mobileGroup===group.label?"⌃":"⌄"}</span></button>
          <div id={`mobile-group-${group.label}`} className="qds-mobile-solutions" hidden={mobileGroup!==group.label}>{mobileGroup===group.label&&group.items.map(item=>item.external?<a key={item.label} href={item.to} onClick={close}>{group.label==="Products"&&<ProductIcon label={item.label}/>}<span><strong>{item.label}</strong><small>{item.description}</small></span></a>:<NavLink key={item.label} to={item.to} onClick={close}>{group.label==="Products"&&<ProductIcon label={item.label}/>}<span><strong>{item.label}</strong><small>{item.description}</small></span></NavLink>)}</div>
        </div>)}
        <div className="qds-mobile-utilities"><a className="qds-mobile-signup" href="https://app.quincestone.com/sign-up">Create account</a><div className="qds-mobile-search"><label htmlFor="mobile-search">Search Quincestone</label><input id="mobile-search" type="search" value={searchQuery} onChange={event=>setSearchQuery(event.target.value)} placeholder="Search"/>{searchQuery.trim()&&<div>{searchResults.map(item=><NavLink key={item.label} to={item.to} onClick={close}>{item.label}</NavLink>)}{!searchResults.length&&<p role="status">No destinations found.</p>}</div>}</div></div>
      </div>
    </header>
    <main ref={contentRef} id="content" tabIndex={-1} onKeyDown={(event)=>{const tab=(event.target as HTMLElement).closest<ComponentRef<"button">>('button[role="tab"]');if(!tab||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(event.key))return;const tabs=Array.from(tab.parentElement?.querySelectorAll<ComponentRef<"button">>('button[role="tab"]')??[]);const index=tabs.indexOf(tab);const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(["ArrowLeft","ArrowUp"].includes(event.key)?-1:1)+tabs.length)%tabs.length;event.preventDefault();tabs[next]?.focus();tabs[next]?.click();}}><Outlet/></main>
    <CorporateFooter/>
  </div>
}
