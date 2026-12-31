import { Link } from "react-router-dom";
import "../corporate-footer.css";
import { QuincestoneWordmark } from "@quincestone/ui/brand-signature";

type FooterLink = { label: string; to: string; external?: boolean };
type FooterGroup = { label: string; links: FooterLink[] };

import { groups as directoryGroups } from "../corporate-directory";
const groups: FooterGroup[] = directoryGroups.map(group=>({label:group.label,links:group.items.map(item=>({...item,label:item.to==="/platform"?"Platform":item.label}))}));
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
    <footer className="corporate-footer qw2-footer" aria-label="Quincestone corporate footer">
      <div className="corporate-footer__inner">
        <section className="corporate-footer__identity" aria-label="Quincestone identity">
          <Link className="corporate-footer__wordmark" to="/" aria-label="Quincestone home"><QuincestoneWordmark /></Link>
          <div>
            <p id="corporate-footer-statement" className="corporate-footer__statement">Technology for a world in motion.</p>
            <p className="corporate-footer__descriptor">Digital experiences, commerce and business infrastructure.</p>
          </div>
          <Link className="qw2-footer-contact" to="/contact">Contact us <span aria-hidden="true">→</span></Link>
        </section>

        <nav className="corporate-footer__nav corporate-footer__nav--desktop" aria-label="Footer navigation">
          {groups.map((group) => (
            <section className={`corporate-footer__group corporate-footer__group--${group.label.toLowerCase()}`} key={group.label} aria-labelledby={`footer-${group.label.toLowerCase()}`}>
              <h2 id={`footer-${group.label.toLowerCase()}`}>{group.label}</h2>
              <div>{group.links.map((link) => <FooterAnchor key={`${group.label}-${link.label}`} link={link} />)}</div>
            </section>
          ))}
        </nav>

        <nav className="corporate-footer__nav corporate-footer__nav--mobile" aria-label="Footer navigation">
          {groups.map((group) => (
            <details key={group.label} className="corporate-footer__disclosure">
              <summary>{group.label}<span aria-hidden="true">+</span></summary>
              <div>{group.links.map((link) => <FooterAnchor key={`${group.label}-${link.label}`} link={link} />)}</div>
            </details>
          ))}
        </nav>

        <div className="corporate-footer__utility">
          <span>© Quincestone</span><a href="https://app.quincestone.com/sign-in">Client sign in</a>
          <nav aria-label="Legal"><div>{legal.map((link) => <FooterAnchor key={link.label} link={link} />)}</div></nav>
        </div>
      </div>
    </footer>
  );
}
