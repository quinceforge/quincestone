import { Link } from "react-router-dom";
import "../corporate-footer.css";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";

type FooterLink = { label: string; to: string; external?: boolean };
type FooterGroup = { label: string; links: FooterLink[] };

const groups: FooterGroup[] = [
  { label: "Platform", links: [{ label: "Overview", to: "/platform" }, { label: "Intelligence", to: "/intelligence" }, { label: "Operations", to: "/operate" }, { label: "Outcomes", to: "/scale" }] },
  { label: "Products", links: [{ label: "Commerce", to: "/commerce" }, { label: "Shop", to: "https://shop.quincestone.com", external: true }, { label: "Business", to: "/business" }, { label: "Edge", to: "/edge" }, { label: "Deals", to: "/deal" }] },
  { label: "Solutions", links: [{ label: "Industries", to: "/industries" }, { label: "Implementation", to: "/process" }] },
  { label: "Explore", links: [{ label: "Discover", to: "/discover" }, { label: "Build", to: "/build" }] },
  { label: "Resources", links: [{ label: "Research", to: "/research" }, { label: "Security", to: "/security" }, { label: "Contact", to: "/contact" }] },
  { label: "Company", links: [{ label: "About us", to: "/about" }, { label: "Careers", to: "/careers" }] },
];

const account: FooterLink[] = [
  { label: "Sign in", to: "https://app.quincestone.com/sign-in", external: true },
  { label: "Create account", to: "https://app.quincestone.com/sign-up", external: true },
  { label: "Orders", to: "https://app.quincestone.com/account/orders", external: true },
  { label: "Saved", to: "https://app.quincestone.com/account/saved", external: true },
];

const legal: FooterLink[] = [
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
  { label: "Cookies", to: "/cookies" },
  { label: "Security", to: "/security" },
];

function FooterAnchor({ link }: { link: FooterLink }) {
  return link.external ? <a href={link.to}>{link.label}</a> : <Link to={link.to}>{link.label}</Link>;
}

export function CorporateFooter() {
  return (
    <footer className="corporate-footer" aria-label="Quincestone corporate footer">
      <div className="corporate-footer__inner">
        <div className="corporate-footer__identity">
          <Link className="corporate-footer__wordmark" to="/" aria-label="Quincestone home"><QuincestoneWordmark /></Link>
        </div>

        <nav className="corporate-footer__nav" aria-label="Footer navigation">
          {groups.map((group) => (
            <section className={`corporate-footer__group corporate-footer__group--${group.label.toLowerCase()}`} key={group.label} aria-labelledby={`footer-${group.label.toLowerCase()}`}>
              <h2 id={`footer-${group.label.toLowerCase()}`}>{group.label}</h2>
              <div>{group.links.map((link) => <FooterAnchor key={`${group.label}-${link.label}`} link={link} />)}</div>
            </section>
          ))}
        </nav>

        <nav className="corporate-footer__account" aria-label="Account">{account.map((link) => <FooterAnchor key={link.label} link={link} />)}</nav>

        <div className="corporate-footer__utility">
          <span>© 2026 Quincestone. All rights reserved.</span>
          <nav aria-label="Legal"><div>{legal.map((link) => <FooterAnchor key={link.label} link={link} />)}</div></nav>
        </div>
      </div>
    </footer>
  );
}
