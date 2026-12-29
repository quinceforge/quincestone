import { Link } from "react-router-dom";
import "./corporate-gateway.css";

type Destination = { title: string; description: string; href: string; external?: boolean };
const destinations: Destination[] = [
  { title: "Shop", description: "Explore carefully selected products through Quincestone Shop.", href: "https://shop.quincestone.com", external: true },
  { title: "Business", description: "Build your digital foundation and improve how customer work gets done.", href: "/business" },
  { title: "Edge", description: "Understand customer demand and route work with clear human oversight.", href: "/edge" },
  { title: "Deals", description: "Explore structured sourcing and commercial engagement opportunities.", href: "/deal" },
];

export function CorporateGateway() {
  return <div className="qs-gateway">
    <section className="qs-gateway-hero" aria-labelledby="gateway-title">
      <div className="qs-gateway-container">
        <p className="qs-gateway-eyebrow">QUINCESTONE · TECHNOLOGY, COMMERCE & BUSINESS</p>
        <h1 id="gateway-title">Building what moves people and businesses forward.</h1>
        <p className="qs-gateway-lede">Discover products, explore commercial opportunities and build stronger businesses through one connected ecosystem.</p>
        <div className="qs-gateway-actions"><Link className="qs-gateway-primary" to="/platform">Explore Quincestone</Link><a className="qs-gateway-secondary" href="https://shop.quincestone.com">Visit the Shop</a></div>
      </div>
    </section>
    <section className="qs-gateway-section" aria-labelledby="gateway-ecosystem">
      <div className="qs-gateway-container">
        <p className="qs-gateway-eyebrow">THE ECOSYSTEM</p>
        <h2 id="gateway-ecosystem">Different needs. One connected company.</h2>
        <div className="qs-gateway-grid">{destinations.map(item => <article className="qs-gateway-card" key={item.title}><h3>{item.title}</h3><p>{item.description}</p>{item.external ? <a href={item.href}>Explore {item.title} <span aria-hidden="true">→</span></a> : <Link to={item.href}>Explore {item.title} <span aria-hidden="true">→</span></Link>}</article>)}</div>
      </div>
    </section>
    <section className="qs-gateway-section qs-gateway-section--subtle" aria-labelledby="gateway-problems"><div className="qs-gateway-container qs-gateway-split"><div><p className="qs-gateway-eyebrow">WHAT WE HELP SOLVE</p><h2 id="gateway-problems">Make the next step clearer.</h2></div><div><p>Finding the right product, sourcing with confidence, improving a customer journey or organizing business operations can be harder than it should be.</p><p>Quincestone connects discovery, commerce and practical business services while keeping important decisions accountable.</p><Link to="/business">Explore business solutions →</Link></div></div></section>
    <section className="qs-gateway-section" aria-labelledby="gateway-method"><div className="qs-gateway-container"><p className="qs-gateway-eyebrow">HOW WE WORK</p><h2 id="gateway-method">Discover. Build. Operate. Improve.</h2><div className="qs-gateway-steps">{["Understand the need","Create the right path","Operate with clear authority","Learn from real outcomes"].map((step,index)=><div key={step}><span>{String(index+1).padStart(2,"0")}</span><h3>{step}</h3></div>)}</div><Link to="/platform">Understand the approach →</Link></div></section>
    <section className="qs-gateway-section qs-gateway-section--subtle" aria-labelledby="gateway-commerce"><div className="qs-gateway-container qs-gateway-split"><div><p className="qs-gateway-eyebrow">COMMERCE & OPPORTUNITY</p><h2 id="gateway-commerce">Better access to products and possibilities.</h2></div><div><p>Explore Quincestone Shop, learn about product sourcing and discover how supplier relationships and structured deals can create useful commercial opportunities.</p><p>Supplier procurement and automated fulfillment capabilities are introduced only when independently verified and available.</p><a href="https://shop.quincestone.com">Explore the Shop →</a></div></div></section>
    <section className="qs-gateway-section" aria-labelledby="gateway-trust"><div className="qs-gateway-container qs-gateway-split"><div><p className="qs-gateway-eyebrow">TRUST & RESPONSIBILITY</p><h2 id="gateway-trust">Clarity before action.</h2></div><div><p>We distinguish demonstrations from live services, preserve human judgment where it matters and make security and operating boundaries visible.</p><Link to="/security">How we approach security →</Link></div></div></section>
    <section className="qs-gateway-final" aria-labelledby="gateway-next"><div className="qs-gateway-container"><p className="qs-gateway-eyebrow">YOUR NEXT STEP</p><h2 id="gateway-next">Find the right place to begin.</h2><div className="qs-gateway-actions"><a className="qs-gateway-primary" href="https://shop.quincestone.com">Shop products</a><Link className="qs-gateway-secondary" to="/contact">Talk to Quincestone</Link></div></div></section>
  </div>;
}
