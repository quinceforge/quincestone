import { Link, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { applySeo } from "../seo";
import { LeadForm } from "../components/LeadForm";
import { commercialTopic } from "../lib/commercial-enquiry";
import type { SubmissionKind } from "../lib/submissions";

const copy: Record<SubmissionKind, [string, string, string]> = {
  assessment_requests: ["EDGE ASSESSMENT", "Find the intelligence gap.", "Describe your current website or application and the operational journey behind it. We’ll identify where intent, knowledge, qualification, and routing can become more coherent."],
  implementation_applications: ["IMPLEMENTATION", "Apply to build with Quincestone.", "Tell us about the platform, workflow, and operating constraints you want to connect."],
  contact_messages: ["CONTACT", "Begin a direct conversation.", "For product, partnership, or implementation questions, send a concise note."],
};

export function FormPage({ kind }: { kind: SubmissionKind }) {
  const [eyebrow, title, intro] = copy[kind];
  useEffect(()=>applySeo({title: `${title} — Quincestone`,description:intro,path:kind==="contact_messages"?"/contact":kind==="implementation_applications"?"/apply":"/assessment"}),[kind,title,intro]);
  const contact = kind === "contact_messages";
  const [params] = useSearchParams();
  const topic = contact ? commercialTopic(params.get("topic")) : undefined;
  return <section className="form-page qs043-form-page">
    <header className="qs043-form-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lede">{intro}</p></header>
    <div className="qs043-form-layout">
      <div className="qs043-form-main">
        <p className="qs043-form-safety">Do not share credentials, payment details or confidential customer information. See our <Link to="/privacy">privacy policy</Link>.</p>
        <LeadForm key={kind + ":" + (topic?.title ?? "")} kind={kind} topic={topic} />
      </div>
      <aside className="qs043-form-guide" aria-label="What to expect">
        <h2>{contact ? "Choose the right conversation" : "Before you apply"}</h2>
        <p>{contact ? "For a business project, sourcing requirement, partnership or support request, describe the outcome you need and select the closest reason." : "Describe the problem, desired deliverable and any relevant constraints. Submission is a request for review, not a contract or confirmation of availability."}</p>
        <h3>What happens next?</h3><p>Keep your submission reference. Quincestone can review your request and discuss scope or the appropriate next step. A submission does not confirm an engagement.</p>
        <h3>Prefer email?</h3><a href="mailto:hello@quincestone.com">hello@quincestone.com</a>
        {!contact && <p><Link to="/assessment">Not sure about your requirements? Start an assessment →</Link></p>}
      </aside>
    </div>
  </section>;
}
