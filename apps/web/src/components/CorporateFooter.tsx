import { Link } from "react-router-dom";
import { QuincestoneWordmark } from "../../../../packages/ui/src/brand-signature";
import { contactEmail, destinations } from "../lib/destinations";

type FooterLink = { label: string; to: string };
type FooterGroup = { label: string; links: FooterLink[] };

const groups: FooterGroup[] = [
  {
    label: "Ecosystem",
    links: [
      { label: "Overview", to: "/ecosystem" },
      { label: "Shop", to: destinations.shop },
      { label: "Deals", to: destinations.deals },
      { label: "Business OS", to: destinations.business },
      { label: "Edge", to: "/edge" },
      { label: "Operator access", to: destinations.admin },
    ],
  },
  {
    label: "Solutions",
    links: [
      { label: "For businesses", to: "/business" },
      { label: "For customers", to: "/customers" },
      { label: "Business assessment", to: "/assessment" },
      { label: "Commerce", to: "/commerce" },
      { label: "Operating model", to: "/platform" },
    ],
  },
  {
    label: "Account",
    links: [
      { label: "Sign in", to: destinations.accountSignIn },
      { label: "Create account", to: destinations.accountSignUp },
      { label: "Orders", to: destinations.accountOrders },
      { label: "Saved", to: destinations.accountSaved },
      { label: "Support", to: destinations.accountSupport },
    ],
  },
  {
    label: "Company",
    links: [
      { label: "About", to: "/about" },
      { label: "Trust and security", to: "/trust" },
      { label: "Research", to: "/research" },
      { label: "Careers", to: "/careers" },
      { label: "Contact and partnerships", to: "/contact" },
    ],
  },
];

const legal: FooterLink[] = [
  { label: "Legal", to: "/legal" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
  { label: "Cookies", to: "/cookies" },
  { label: "Security", to: "/security" },
];

function FooterAnchor({ link }: { link: FooterLink }) {
  return link.to.startsWith("http") ? <a href={link.to}>{link.label}</a> : <Link to={link.to}>{link.label}</Link>;
}

export function CorporateFooter() {
  return (
    <footer className="cx-footer" aria-label="Quincestone corporate footer">
      <div className="cx-container">
        <div className="cx-footer__top">
          <div className="cx-footer__identity">
            <Link className="cx-footer__wordmark" to="/" aria-label="Quincestone home"><QuincestoneWordmark /></Link>
            <p className="cx-footer__statement">Intent into outcomes.</p>
            <p className="cx-footer__descriptor">Quincestone turns intent into coordinated action and measurable outcomes.</p>
            <a className="cx-footer__email" href={`mailto:${contactEmail}`}>{contactEmail}</a>
          </div>
          <nav className="cx-footer__nav" aria-label="Footer navigation">
            {groups.map((group) => (
              <section key={group.label} aria-labelledby={`footer-${group.label.toLowerCase()}`}>
                <h2 id={`footer-${group.label.toLowerCase()}`}>{group.label}</h2>
                <ul>{group.links.map((link) => <li key={link.label}><FooterAnchor link={link} /></li>)}</ul>
              </section>
            ))}
          </nav>
        </div>
        <div className="cx-footer__utility">
          <span>© {new Date().getFullYear()} Quincestone. Built in Nigeria for international markets.</span>
          <nav aria-label="Legal"><ul>{legal.map((link) => <li key={link.label}><FooterAnchor link={link} /></li>)}</ul></nav>
        </div>
      </div>
    </footer>
  );
}
