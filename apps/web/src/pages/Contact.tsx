import { useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Arrow, PageHero, Reveal } from "../components/corporate";
import { LeadForm } from "../components/LeadForm";
import { contactEmail, destinations } from "../lib/destinations";
import type { ContactReason } from "../lib/scheduling";
import { applySeo } from "../seo";

const reasons: ContactReason[] = ["request-assessment", "discuss-implementation", "platform-integration", "media", "general", "technical", "legal-privacy"];

type Pathway = { title: string; text: string; reason?: ContactReason; href?: string; cta: string };

const pathways: Pathway[] = [
  { title: "Business services", text: "Build or improve your website, operations or launch plan with Quincestone.", reason: "discuss-implementation", cta: "Discuss a project" },
  { title: "Partnerships and integrations", text: "Supply products, integrate a platform or propose a commercial partnership.", reason: "platform-integration", cta: "Propose a partnership" },
  { title: "Orders and account help", text: "Questions about an order or your account are fastest from Account support.", href: destinations.accountSupport, cta: "Open Account support" },
  { title: "Press and media", text: "Interviews, company information and media enquiries.", reason: "media", cta: "Contact media relations" },
  { title: "Legal and privacy", text: "Data requests, privacy questions and legal correspondence.", reason: "legal-privacy", cta: "Send a legal or privacy enquiry" },
  { title: "Technical issues", text: "Something on a Quincestone website is not working as it should.", reason: "technical", cta: "Report an issue" },
];

export function ContactPage() {
  const [params] = useSearchParams();
  const requested = params.get("reason") as ContactReason | null;
  const reason: ContactReason = requested && reasons.includes(requested) ? requested : "general";
  const { hash } = useLocation();
  useEffect(() => { if (hash === "#contact-form") document.getElementById("contact-form")?.scrollIntoView?.({ block: "start" }); }, [hash, reason]);
  useEffect(() => applySeo({ title: "Contact and partnerships | Quincestone", description: "Contact Quincestone about business services, partnerships and integrations, media, legal and privacy questions, or order support.", path: "/contact" }), []);

  return <div className="cx-page">
    <PageHero eyebrow="Contact and partnerships" title="Talk to Quincestone." lede="Choose the pathway closest to your request so it reaches the right people. Every message is recorded with a reference and reviewed by a person."
      aside={<dl className="cx-facts"><div><dt>Email</dt><dd><a href={`mailto:${contactEmail}`}>{contactEmail}</a></dd></div><div><dt>Customer support</dt><dd><a href={destinations.accountSupport}>Account support</a></dd></div><div><dt>Security reports</dt><dd><Link to="/trust">See how to report</Link></dd></div></dl>} />

    <section className="cx-section">
      <div className="cx-container">
        <div className="cx-pathways">
          {pathways.map((pathway, index) => <Reveal key={pathway.title} delay={(index % 3) * 50}>
            {pathway.href
              ? <a className="cx-pathway" href={pathway.href}><h2 className="cx-h4">{pathway.title}</h2><p>{pathway.text}</p><span className="cx-link">{pathway.cta}<Arrow external /></span></a>
              : <Link className="cx-pathway" to={`/contact?reason=${pathway.reason}#contact-form`} aria-current={pathway.reason === reason ? "true" : undefined}><h2 className="cx-h4">{pathway.title}</h2><p>{pathway.text}</p><span className="cx-link">{pathway.cta}<Arrow /></span></Link>}
          </Reveal>)}
        </div>
      </div>
    </section>

    <section className="cx-section cx-paper" data-qs-theme="light" id="contact-form">
      <div className="cx-container cx-split cx-split--form">
        <div><p className="cx-eyebrow">Send a message</p><h2 className="cx-h2">Begin a direct conversation.</h2><p className="cx-body">A concise note is enough. Please do not include passwords, card numbers or other credentials.</p></div>
        <div className="cx-form"><LeadForm key={reason} kind="contact_messages" initialReason={reason} /></div>
      </div>
    </section>
  </div>;
}
