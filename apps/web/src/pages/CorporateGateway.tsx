import { Link } from "react-router-dom";
import "./corporate-gateway.css";

const products = [
  {title:"Business",description:"Establish your digital foundation, reach customers and organize the work behind your business.",to:"/business",signal:"Websites · Commerce · Operations",kind:"business",image:"business-workspace.webp"},
  {title:"Edge",description:"Understand enquiries, qualify requests and route the next action within your business rules.",to:"/edge",signal:"Intent · Policy · Human review",kind:"edge",image:"edge-precision.webp"},
  {title:"Shop",description:"Explore useful products across Drive, Home, Pet, Travel and Work.",to:"https://shop.quincestone.com",signal:"Five departments",kind:"shop"},
  {title:"Deals",description:"Discuss sourcing, proposals and commercial opportunities with clear scope and responsibilities.",to:"/deal",signal:"Proposals · Sourcing · Agreements",kind:"deals",image:"deals-structured.webp"},
];
export function CorporateGateway() {
  return <div className="qs-gateway">
    <section className="qs-gateway-hero" aria-labelledby="gateway-title">
      <div className="qs-gateway-container qs015-hero-grid">
        <div className="qs015-hero-copy"><h1 id="gateway-title">Build better businesses. Create lasting value.</h1><p className="qs-gateway-lede">Create a digital presence that earns trust, turn customer interest into organized work, and build the systems your business needs to grow.</p>
        <div className="qs-gateway-actions"><Link className="qs-gateway-primary" to="/assessment">Start an assessment</Link><Link className="qs-gateway-secondary" to="/business">Explore business services</Link></div></div>
        <div className="qs015-hero-image"><img src="/experience/institutional-motion.webp" width={1672} height={941} alt="" fetchPriority="high" decoding="async"/></div>
      </div>
    </section>
    <section className="qs-gateway-section" aria-labelledby="gateway-ecosystem"><div className="qs-gateway-container">
      <h2 id="gateway-ecosystem">What do you want to achieve?</h2><p className="qs040-section-lede">Build a business, improve customer operations, buy products or explore a commercial opportunity. Choose the right starting point for your goal.</p>
      <div className="qs-gateway-grid">{products.map(product=><article className={"qs-gateway-card qs015-product-"+product.kind} key={product.title}>
        {product.image?<div className="qs015-product-photo"><img src={"/experience/"+product.image} alt="" decoding="async"/></div>:<div className="qs015-shop-directory"><p>Browse by department</p><ul>{["Drive","Home","Pet","Travel","Work"].map(department=><li key={department}>{department}</li>)}</ul></div>}<h3>{product.title}</h3><p>{product.description}</p><small>{product.signal}</small>
        {product.to.startsWith("https")?<a href={product.to}>Visit the Shop →</a>:<Link to={product.to}>Explore {product.title} →</Link>}</article>)}</div>
    </div></section>
    <section className="qs-gateway-section qs-gateway-section--subtle"><div className="qs-gateway-container qs-gateway-split"><div><h2>Build the digital foundation your business needs.</h2><p>From the first website to a more useful customer journey, work with Quincestone to scope a practical solution.</p><Link to="/business">Explore business services →</Link></div><div className="qs015-service-list">
      {[["Launch a website","A clear digital home for your business or organization."],["Improve an existing experience","Make discovery, enquiries and purchase journeys easier."],["Connect customer requests to work","Define intake, routing and human review."],["Plan a commercial launch","Scope your offer, payment journey and delivery responsibilities."]].map(([service,detail])=><div key={service}><strong>{service}</strong><p>{detail}</p></div>)}</div></div></section>
    <section className="qs-gateway-section"><div className="qs-gateway-container qs-gateway-split"><div><h2>See how a customer request becomes useful work.</h2><p>Explore a fictional demonstration of Edge. No live customer records or consequential actions are represented.</p><Link to="/demo/experience">Try the demonstration →</Link></div><ol className="qs015-flow"><li>Customer request</li><li>Intent and qualification</li><li>Policy and human review</li><li>Proposed next action</li></ol></div></section>
    <section className="qs-gateway-section qs-gateway-section--subtle"><div className="qs-gateway-container"><h2>Discover. Build. Operate. Scale.</h2><div className="qs-gateway-steps">{[["Discover","Understand the need","/discover"],["Build","Create the right infrastructure","/build"],["Operate","Work with clear authority","/operate"],["Scale","Improve from real outcomes","/scale"]].map(([label,description,to])=><div key={label}><h3><Link to={to}>{label}</Link></h3><p>{description}</p></div>)}</div><Link to="/platform">Explore Quincestone</Link></div></section>
    <section id="gateway-commerce" className="qs-gateway-section"><div className="qs-gateway-container qs-gateway-split"><div><h2>Better access to products and possibilities.</h2><p>Explore the five Shop departments or discuss sourcing and commercial opportunities. Supplier procurement and automated fulfillment capabilities are introduced only when independently verified and available.</p><Link to="/opportunities">Explore opportunities →</Link></div><div><h3>Find your industry</h3><p>Explore illustrative workflows for roofing, solar, dental administration and professional services.</p><Link to="/industries">Explore industries →</Link><h3>Research and ideas</h3><p>Learn about the principles behind our systems.</p><Link to="/research">Explore research →</Link></div></div></section>
    <section className="qs-gateway-section qs-gateway-section--subtle"><div className="qs-gateway-container qs-gateway-split"><div><h2>Intent into outcomes.</h2><p>We distinguish demonstrations from live services, preserve human judgment and communicate our operating boundaries.</p><Link to="/security">How we approach security →</Link></div><div><h3>Ready to discuss your next step?</h3><p>Tell us what you need to build, improve or source.</p><Link className="button" to="/assessment">Start an assessment</Link><p><Link to="/product-discovery">Not sure where to start? Find your path →</Link></p><p><Link to="/contact">Contact Quincestone →</Link></p></div></div></section>
  </div>;
}
