import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "../marketing.css";
import "../p2-interaction.css";
import "../web-reconciliation.css";
import "../footer-mobile-architecture.css";
import { CorporateFooter } from "./CorporateFooter";
import { activateMobileNavigation } from "../lib/mobile-navigation";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";

import { groups, searchDestinations, type Destination } from "../corporate-directory";
function SearchIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg>}
function DestinationLink({item,close,detail=true}:{item:Destination;close:()=>void;detail?:boolean}){
  const content=<><strong>{item.label}</strong>{detail&&<small>{item.description}</small>}</>;
  return item.external?<a href={item.to} onClick={close}>{content}</a>:<NavLink to={item.to} onClick={close}>{content}</NavLink>;
}
export function Layout(){
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); if(document.activeElement?.closest("#mobile-panel"))document.getElementById("content")?.focus({preventScroll:true}); }, [pathname]);
  const[open,setOpen]=useState<string|null>(null);
  const[mobile,setMobile]=useState(false);
  const[searchQuery,setSearchQuery]=useState("");
  const headerRef=useRef<ComponentRef<"header">>(null);
  const mobileButtonRef=useRef<ComponentRef<"button">>(null);
  const mobilePanelRef=useRef<ComponentRef<"div">>(null);
  const groupButtons=useRef<Record<string,ComponentRef<"button">|null>>({});
  const [mobileGroup,setMobileGroup]=useState<string|null>(null);
  const searchButtonRef=useRef<ComponentRef<"button">>(null);
  const searchResults=searchDestinations.filter(item=>!searchQuery.trim()||searchQuery.trim().toLowerCase().split(/\s+/).every(word=>`${item.label} ${item.description}`.toLowerCase().includes(word)));
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(open==="search")searchButtonRef.current?.focus();if(open&&open!=="search")groupButtons.current[open]?.focus();if(mobile)mobileButtonRef.current?.focus();setOpen(null);setMobile(false);setSearchQuery("");setMobileGroup(null)}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[open,mobile]);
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
  useEffect(()=>{
    if(!open)return;
    const dismiss=(event:Event)=>{if(event.target instanceof window.Node&&!headerRef.current?.contains(event.target)){setOpen(null);setSearchQuery("");}};
    const focusOutside=(event:Event)=>{if(event.target instanceof window.Node&&!headerRef.current?.contains(event.target)){setOpen(null);setSearchQuery("");}};
    document.addEventListener("pointerdown",dismiss);document.addEventListener("focusin",focusOutside);
    return()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("focusin",focusOutside);};
  },[open]);
  const close=()=>{setOpen(null);setMobile(false);setMobileGroup(null);setSearchQuery("");};
  useEffect(()=>{setOpen(null);setMobile(false);setMobileGroup(null);setSearchQuery("");},[pathname]);
  return <div className="site-shell corporate-shell qs-web-002">
    <a className="skip-link" href="#content">Skip to content</a>
    <header ref={headerRef} className="marketing-header">
      <Link className="brand" to="/" aria-label="Quincestone home" onClick={close}><QuincestoneWordmark className="master-wordmark" /></Link>
      <nav className="marketing-nav" aria-label="Primary navigation">
        {groups.map(group=><div key={group.label} className="nav-group" data-open={open===group.label}><button type="button" ref={node=>{groupButtons.current[group.label]=node;}} className="nav-trigger" aria-expanded={open===group.label} aria-controls={open===group.label?"nav-"+group.label:undefined} onClick={()=>{setSearchQuery("");setOpen(open===group.label?null:group.label);}}>{group.label}<span className="qw2-chevron" aria-hidden="true"/></button>{open===group.label&&<div id={"nav-"+group.label} className="nav-popover qs-mega" aria-label={group.label+" destinations"}>{group.items.map(item=><DestinationLink key={item.to} item={item} close={close}/>)}</div>}</div>)}
      </nav>
      <div className="marketing-actions header-utilities">
        <div className="header-search"><button ref={searchButtonRef} className="header-icon" type="button" aria-label="Search" aria-expanded={open==="search"} aria-controls={open==="search"?"corporate-search":undefined} onClick={()=>{setSearchQuery("");setOpen(open==="search"?null:"search");}}><SearchIcon/></button>{open==="search"&&<div id="corporate-search" className="search-popover"><label htmlFor="site-search">Search Quincestone</label><input id="site-search" autoFocus value={searchQuery} onChange={event=>setSearchQuery(event.target.value)} placeholder="Find a product, solution or page" /><div className="qs015-search-results">{searchResults.map(item=><DestinationLink key={item.to} item={item} close={close}/>)}</div>{searchResults.length===0&&<p role="status">No destinations found. Try a different term.</p>}</div>}</div>
        <Link className="header-signup" to="/assessment" onClick={close}>Get started</Link>
      </div>
      <button ref={mobileButtonRef} className="marketing-menu" aria-label={mobile?"Close menu":"Open menu"} aria-expanded={mobile} aria-controls="mobile-panel" onClick={()=>{setOpen(null);setMobile(v=>!v);setMobileGroup(null);setSearchQuery("");}}><span/></button>
      <div ref={mobilePanelRef} id="mobile-panel" className="mobile-panel" data-open={mobile} hidden={!mobile} aria-hidden={!mobile}>
        <Link className="mobile-cta button" to="/assessment" onClick={close}>Start an assessment</Link>
        <label className="qs015-mobile-search">Search Quincestone<input value={searchQuery} onChange={event=>setSearchQuery(event.target.value)} placeholder="Find a page"/></label>
        {searchQuery.trim()?<div className="qs015-mobile-results">{searchResults.length?searchResults.map(item=><DestinationLink key={item.to} item={item} close={close} detail={false}/>):<p role="status">No destinations found.</p>}</div>:groups.map(group=><div className="qs015-mobile-group" key={group.label}><button type="button" aria-expanded={mobileGroup===group.label} aria-controls={"mobile-"+group.label} onClick={()=>setMobileGroup(mobileGroup===group.label?null:group.label)}>{group.label}<span aria-hidden="true">{mobileGroup===group.label?"−":"+"}</span></button><div id={"mobile-"+group.label} hidden={mobileGroup!==group.label}>{group.items.map(item=><DestinationLink key={item.to} item={item} close={close} detail={false}/>)}</div></div>)}
      </div>
    </header>
    <main id="content" tabIndex={-1} onKeyDown={(event)=>{const tab=(event.target as HTMLElement).closest<ComponentRef<"button">>('button[role="tab"]');if(event.defaultPrevented||!tab||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(event.key))return;const scope=tab.closest('[role="tablist"]');const tabs=Array.from(scope?.querySelectorAll<ComponentRef<"button">>('button[role="tab"]:not(:disabled)')??[]);const index=tabs.indexOf(tab);if(index<0)return;const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(["ArrowLeft","ArrowUp"].includes(event.key)?-1:1)+tabs.length)%tabs.length;event.preventDefault();tabs[next]?.focus();tabs[next]?.click();}}><Outlet/></main>
    <CorporateFooter/>
  </div>
}
