import { Link } from "react-router-dom";
import "./corporate-gateway.css";

const products = [
  {title:"Business",description:"Create your digital foundation and improve the way customers discover, enquire and buy.",to:"/business",signal:"Websites · Commerce · Operations",kind:"business",image:"business-workspace.webp"},
  {title:"Edge",description:"Turn customer intent into qualified, organized work with clear policy and human review.",to:"/edge",signal:"Intent · Policy · Human review",kind:"edge",image:"edge-precision.webp"},
  {title:"Shop",description:"Discover practical products for everyday life and work.",to:"https://shop.quincestone.com",signal:"Five departments",kind:"shop"},
  {title:"Deals",description:"Discuss sourcing, proposals and commercial opportunities with clear scope and responsibilities.",to:"/deal",signal:"Proposals · Sourcing · Agreements",kind:"deals",image:"deals-structured.webp"},
];
const services = [
  ["Launch a website","Give your business a clear digital home."],
  ["Improve customer journeys","Make discovery, enquiries and purchase easier."],
  ["Connect requests to work","Define intake, routing and human review."],
  ["Plan a commercial launch","Scope your offer, payment and delivery responsibilities."],
];
const stages = [
  ["Discover","Understand the need","/discover"],
  ["Build","Create the right infrastructure","/build"],
  ["Operate","Work with clear authority","/operate"],
  ["Scale","Improve from real outcomes","/scale"],
];

export function CorporateGateway() {
  return <div className="qw2-home">
    <section className="qw2-hero" aria-labelledby="gateway-title">
      <img className="qw2-hero-image" src="/experience/institutional-motion.webp" width={1672} height={941} alt="" fetchPriority="high" decoding="async"/>
      <div className="qw2-wrap qw2-hero-content">
        <h1 id="gateway-title">Build better businesses. Create lasting value.</h1>
        <p>Digital experiences, commerce and business infrastructure — designed around the work you need to do.</p>
        <div className="qw2-actions"><Link className="qw2-button qw2-button--light" to="/assessment">Start an assessment</Link><Link className="qw2-button qw2-button--outline" to="/business">Explore business services <span aria-hidden="true">↗</span></Link></div>
      </div>
      <div className="qw2-wrap qw2-hero-links"><Link to="/platform">The Quincestone platform <span aria-hidden="true">→</span></Link><Link to="/product-discovery">Find your starting point <span aria-hidden="true">→</span></Link></div>
    </section>
    <section className="qw2-section" aria-labelledby="gateway-ecosystem"><div className="qw2-wrap">
      <div className="qw2-section-heading"><h2 id="gateway-ecosystem">One Quincestone.<br/>Four ways forward.</h2><p>Build a business, organize customer operations, shop useful products or explore a commercial opportunity. Start with the path that fits your needs.</p></div>
      <div className="qw2-products">{products.map(product=><article className={"qw2-product qw2-product--"+product.kind} key={product.title}>
        {product.image?<div className="qw2-product-image"><img src={"/experience/"+product.image} alt="" decoding="async" loading="lazy"/></div>:<div className="qw2-departments"><p>Browse by department</p><ul>{["Drive","Home","Pet","Travel","Work"].map(department=><li key={department}>{department}</li>)}</ul></div>}
        <div className="qw2-product-content"><div className="qw2-product-top"><h3>{product.title}</h3><span>{product.signal}</span></div><p>{product.description}</p>
        {product.to.startsWith("https")?<a className="qw2-text-link" href={product.to}>Visit the Shop <span aria-hidden="true">↗</span></a>:<Link className="qw2-text-link" to={product.to}>Explore {product.title} <span aria-hidden="true">→</span></Link>}</div>
      </article>)}</div>
    </div></section>
    <section className="qw2-section qw2-section--silver" aria-labelledby="qw2-services"><div className="qw2-wrap qw2-split">
      <div><h2 id="qw2-services">Build what your business needs next.</h2><p>From your first website to a more useful customer journey, work with Quincestone to scope a practical solution.</p><Link className="qw2-text-link" to="/business">Explore business services <span aria-hidden="true">→</span></Link></div>
      <ul className="qw2-services">{services.map(([service,detail])=><li key={service}><h3>{service}</h3><p>{detail}</p></li>)}</ul>
    </div></section>
    <section className="qw2-section qw2-section--dark" aria-labelledby="qw2-edge"><div className="qw2-wrap qw2-split">
      <div><h2 id="qw2-edge">From customer intent to useful work.</h2><p>See how Edge can qualify a request and propose a next action within clear operating boundaries.</p><Link className="qw2-button qw2-button--light" to="/demo/experience">Try the demonstration <span aria-hidden="true">→</span></Link><p className="qw2-note">Fictional demonstration. No live customer records or consequential actions are represented.</p></div>
      <ol className="qw2-flow">{["Customer request","Intent and qualification","Policy and human review","Proposed next action"].map((step,index)=><li key={step}><span aria-hidden="true">{String(index+1).padStart(2,"0")}</span>{step}</li>)}</ol>
    </div></section>
    <section className="qw2-section" aria-labelledby="qw2-model"><div className="qw2-wrap">
      <div className="qw2-section-heading"><h2 id="qw2-model">A clearer way to progress.</h2><p>Understand the opportunity, build the foundation, operate responsibly and improve from real outcomes.</p></div>
      <div className="qw2-stages">{stages.map(([label,description,to])=><Link to={to} key={label}><h3>{label}</h3><p>{description}</p><span aria-hidden="true">→</span></Link>)}</div>
      <Link className="qw2-text-link" to="/platform">Explore the platform <span aria-hidden="true">→</span></Link>
    </div></section>
    <section className="qw2-section qw2-section--silver" aria-labelledby="qw2-possibilities"><div className="qw2-wrap">
      <div className="qw2-section-heading"><h2 id="qw2-possibilities">Explore what is possible.</h2><p>Find relevant opportunities, understand how we approach industry challenges and learn the principles behind our work.</p></div>
      <div className="qw2-resources">
        <article><img src="/experience/opportunities-horizon.webp" alt="" loading="lazy" decoding="async"/><div><h3>Commercial opportunities</h3><p>Discuss sourcing and commercial possibilities.</p><Link className="qw2-text-link" to="/opportunities">Explore opportunities <span aria-hidden="true">→</span></Link></div></article>
        <article><div><h3>Industries</h3><p>Explore illustrative workflows across roofing, solar, dental administration and professional services.</p><Link className="qw2-text-link" to="/industries">Find your industry <span aria-hidden="true">→</span></Link></div><div><h3>Research and ideas</h3><p>Learn about the principles behind our systems.</p><Link className="qw2-text-link" to="/research">Explore research <span aria-hidden="true">→</span></Link></div></article>
      </div>
      <p className="qw2-note">Supplier procurement and automated fulfillment capabilities are introduced only when independently verified and available.</p>
    </div></section>
    <section className="qw2-section" aria-labelledby="qw2-trust"><div className="qw2-wrap qw2-split">
      <div><h2 id="qw2-trust">Intent into outcomes.</h2><p>We distinguish demonstrations from live services, preserve human judgment and communicate our operating boundaries.</p><Link className="qw2-text-link" to="/security">Our approach to security <span aria-hidden="true">→</span></Link></div>
      <div className="qw2-contact"><h3>Let’s discuss your next step.</h3><p>Tell us what you need to build, improve or source.</p><Link className="qw2-button qw2-button--dark" to="/assessment">Start an assessment</Link><Link className="qw2-text-link" to="/contact">Contact Quincestone <span aria-hidden="true">→</span></Link></div>
    </div></section>
  </div>;
}
