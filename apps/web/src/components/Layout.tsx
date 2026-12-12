import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import "../marketing.css";
import "../p2-interaction.css";
import "../web-reconciliation.css";
import "../footer-mobile-architecture.css";
import { CorporateFooter } from "./CorporateFooter";
import { CorporateIdentity } from "./CorporateIdentity";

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
function SearchIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 5 5"/></svg>}
function AccountIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.4"/><path d="M5.7 20c.6-4 2.8-6.1 6.3-6.1s5.7 2.1 6.3 6.1"/></svg>}
function Menu({items,close}:{items:Item[];close:()=>void}){return <div className="nav-popover qs-mega" aria-label="Platform destinations">{items.map(item=>item.external?<a key={item.label} href={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></a>:<NavLink key={item.label} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></NavLink>)}</div>}

export function Layout(){
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); if(document.activeElement?.closest("#mobile-panel"))document.getElementById("content")?.focus({preventScroll:true}); }, [pathname]);
  const[open,setOpen]=useState<string|null>(null);
  const[mobile,setMobile]=useState(false);
  const[mobileGroup,setMobileGroup]=useState(false);
  const[searchQuery,setSearchQuery]=useState("");
  const mobileButtonRef=useRef<ComponentRef<"button">>(null);
  const mobilePanelRef=useRef<ComponentRef<"div">>(null);
  const platformButtonRef=useRef<ComponentRef<"button">>(null);
  const searchButtonRef=useRef<ComponentRef<"button">>(null);
  const searchResults=searchItems.filter(item=>!searchQuery.trim()||`${item.label} ${item.description}`.toLowerCase().includes(searchQuery.toLowerCase()));
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){if(open==="search")searchButtonRef.current?.focus();if(open==="platform"||open==="solutions")platformButtonRef.current?.focus();if(mobile)mobileButtonRef.current?.focus();setOpen(null);setMobile(false)}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[open,mobile]);
  useEffect(()=>{
    if(!mobile)return;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    mobilePanelRef.current?.querySelector<ComponentRef<"a">>("a")?.focus();
    const key=(event:KeyboardEvent)=>{
      if(event.key!=="Tab")return;
      const controls=[mobileButtonRef.current,...Array.from(mobilePanelRef.current?.querySelectorAll<HTMLElement>("a, button")??[])].filter((node):node is HTMLElement=>!!node);
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    };
    const resize=()=>{if(window.innerWidth>1100)setMobile(false);};
    window.addEventListener("keydown",key);window.addEventListener("resize",resize);
    return()=>{document.body.style.overflow=previousOverflow;window.removeEventListener("keydown",key);window.removeEventListener("resize",resize);};
  },[mobile]);
  const close=()=>{setOpen(null);setMobile(false);setMobileGroup(false)};
  const environment: Record<string,string> = {"platform":"platform","commerce":"commerce","business":"business","edge":"edge","deal":"deal","about":"company","careers":"company","research":"resources","discover":"explore","build":"platform","operate":"business","scale":"explore","industries":"business","process":"platform","intelligence":"edge"};
  const scene = environment[pathname.split("/").filter(Boolean).join("/")] ?? undefined;
  return <div className="site-shell corporate-shell" data-qds-environment={scene}>
    <a className="skip-link" href="#content">Skip to content</a>
    <header className="marketing-header">
      <Link className="brand" to="/" aria-label="Quincestone home" onClick={close}><CorporateIdentity className="master-wordmark" /></Link>
      <nav className="marketing-nav" aria-label="Primary navigation">
        <div className="nav-group" data-open={open==="platform"}><button ref={platformButtonRef} className="nav-trigger" aria-expanded={open==="platform"} onClick={()=>setOpen(open==="platform"?null:"platform")}>Platform</button>{open==="platform"&&<Menu items={platform} close={close}/>}</div>
        <div className="nav-group" data-open={open==="solutions"}><button className="nav-trigger" aria-expanded={open==="solutions"} onClick={()=>setOpen(open==="solutions"?null:"solutions")}>Solutions</button>{open==="solutions"&&<Menu items={solutions} close={close}/>}</div>
        <NavLink to="/edge">Edge</NavLink>
        <NavLink to="/business">Business</NavLink>
        <NavLink to="/commerce">Commerce</NavLink>
        <NavLink to="/deal">Deal</NavLink>
      </nav>
      <div className="marketing-actions header-utilities">
        <div className="header-search"><button ref={searchButtonRef} className="header-icon" type="button" aria-label="Search" aria-expanded={open==="search"} aria-controls="corporate-search" onClick={()=>setOpen(open==="search"?null:"search")}><SearchIcon/></button>{open==="search"&&<div id="corporate-search" className="search-popover"><label htmlFor="site-search">Search Quincestone</label><input id="site-search" autoFocus value={searchQuery} onChange={(event)=>setSearchQuery(event.target.value)} placeholder="Platform, Edge, Business…" /> <div>{searchResults.map(item=><NavLink key={item.label} to={item.to} onClick={close}><strong>{item.label}</strong><small>{item.description}</small></NavLink>)}</div>{searchResults.length===0&&<p role="status">No destinations found. Try Platform, Edge, or Business.</p>}</div>}</div>
        <a className="header-icon" href="https://account.quincestone.com" aria-label="Account"><AccountIcon/></a>
        <a className="header-signup" href="https://account.quincestone.com/sign-up">Create account</a>
      </div>
      <button ref={mobileButtonRef} className="marketing-menu" aria-label={mobile?"Close menu":"Open menu"} aria-expanded={mobile} aria-controls="mobile-panel" onClick={()=>setMobile(v=>!v)}><span/></button>
      <div ref={mobilePanelRef} id="mobile-panel" className="mobile-panel" data-open={mobile} aria-hidden={!mobile}>
        
        <NavLink to="/platform" onClick={close}>Platform</NavLink>
        <button type="button" className="qds-mobile-disclosure" aria-expanded={mobileGroup} aria-controls="mobile-solutions" onClick={()=>setMobileGroup(v=>!v)}>Solutions <span aria-hidden="true">{mobileGroup?"−":"+"}</span></button>
        {mobileGroup&&<div id="mobile-solutions" className="qds-mobile-solutions">{solutions.map(item=><NavLink key={item.label} to={item.to} onClick={close}>{item.label}</NavLink>)}</div>}
        <NavLink to="/edge" onClick={close}>Edge</NavLink>
        <NavLink to="/business" onClick={close}>Business</NavLink>
        <NavLink to="/commerce" onClick={close}>Commerce</NavLink>
        <NavLink to="/deal" onClick={close}>Deal</NavLink>
        <a href="https://account.quincestone.com">Account</a>
        <a href="https://account.quincestone.com/sign-up">Create account</a>
      </div>
    </header>
    <main id="content" tabIndex={-1} onKeyDown={(event)=>{const tab=(event.target as HTMLElement).closest<ComponentRef<"button">>('button[role="tab"]');if(!tab||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(event.key))return;const tabs=Array.from(tab.parentElement?.querySelectorAll<ComponentRef<"button">>('button[role="tab"]')??[]);const index=tabs.indexOf(tab);const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(["ArrowLeft","ArrowUp"].includes(event.key)?-1:1)+tabs.length)%tabs.length;event.preventDefault();tabs[next]?.focus();tabs[next]?.click();}}><Outlet/></main>
    <CorporateFooter/>
  </div>
}
