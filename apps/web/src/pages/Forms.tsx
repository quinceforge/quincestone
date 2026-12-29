import { Link } from "react-router-dom";
import { useEffect } from "react";
import { applySeo } from "../seo";
import { LeadForm } from "../components/LeadForm";
import type { SubmissionKind } from "../lib/submissions";

const copy: Record<SubmissionKind, [string, string, string]> = {
  assessment_requests: ["EDGE ASSESSMENT", "Find the intelligence gap.", "Describe your current website or application and the operational journey behind it. We’ll identify where intent, knowledge, qualification, and routing can become more coherent."],
  implementation_applications: ["IMPLEMENTATION", "Apply to build with Quincestone.", "Tell us about the platform, workflow, and operating constraints you want to connect."],
  contact_messages: ["CONTACT", "Begin a direct conversation.", "For product, partnership, or implementation questions, send a concise note."],
};

export function FormPage({ kind }: { kind: SubmissionKind }) {
  const [eyebrow, title, intro] = copy[kind];
  useEffect(()=>applySeo({title: `${title} — Quincestone`,description:intro,path:kind==="contact_messages"?"/contact":kind==="implementation_applications"?"/apply":"/assessment"}),[kind,title,intro]);
  return <section className="form-page"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lede">{intro}</p><div className="qs015-editorial"><h2>{kind==="contact_messages"?"Choose the right conversation":"Before you apply"}</h2><p>{kind==="contact_messages"?"For a business project, sourcing requirement, partnership or support request, describe the outcome you need and select the relevant reason.":"Describe the problem, desired deliverable and any relevant constraints. Submission is a request for review, not a contract or confirmation of availability."}</p><p>Do not share credentials, payment details or confidential customer information. See our <Link to="/privacy">privacy policy</Link>. For direct assistance, email <a href="mailto:hello@quincestone.com">hello@quincestone.com</a>.</p></div><LeadForm kind={kind} /></section>;
}
