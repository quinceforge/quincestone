import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { createSubmissionAttempt, submit, type SubmissionKind } from "../lib/submissions";
import type { CommercialTopic } from "../lib/commercial-enquiry";
import { IntakeChallenge } from "./IntakeChallenge";

function validWebsite(value: string) {
  if (!value.trim()) return true;
  try { const url = new URL(value.trim()); return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password && value.trim().length <= 300; } catch { return false; }
}

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  company: z.string().trim().max(120),
  website: z.string().trim().refine(validWebsite),
  message: z.string().trim().min(10).max(2000),
  contact_reason: z.enum(["request-assessment", "discuss-implementation", "platform-integration", "media", "general", "technical", "legal-privacy"]).optional(),
  company_site: z.string().max(0),
});
type FormValues = z.infer<typeof schema>;

export function LeadForm({ kind, topic }: { kind: SubmissionKind; topic?: CommercialTopic }) {
  const started = useRef(Date.now());
  const inFlight = useRef(false);
  const attempt = useRef(createSubmissionAttempt());
  const [challenge,setChallenge] = useState("");
  const [challengeCycle,setChallengeCycle] = useState(0);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ reference: string }>();
  const { register, handleSubmit, formState: { errors }, reset } = useForm<FormValues>({ defaultValues: { name: "", email: "", company: "", website: "", message: "", company_site: "", contact_reason: kind === "contact_messages" ? (topic?.reason ?? "general") : undefined } });

  const onSubmit = handleSubmit(async (values) => {
    if (inFlight.current || !challenge) return;
    const parsed = schema.safeParse(values);
    if (!parsed.success || Date.now() - started.current < 2500) {
      setStatus("Please review the form and take a moment before submitting.");
      return;
    }
    inFlight.current = true;
    setFailed(false);
    setStatus("");
    setBusy(true);
    const normalized = { ...parsed.data, website: parsed.data.website ? new URL(parsed.data.website).toString() : "" };
    const result = await submit(kind, normalized, challenge, attempt.current(kind, normalized));
    setChallenge("");setChallengeCycle(c=>c+1);
    inFlight.current = false;
    setBusy(false);
    if (result.ok) { setStatus(kind === "implementation_applications" ? "Your application has been submitted for review." : "Submission received."); setSaved({ reference: result.reference }); reset(); }
    else { setFailed(true); setStatus(result.message); }
  });

  return (
    <>{!saved && <form className="lead-form" onSubmit={onSubmit} noValidate>
      <div className="field-grid">
        <label>Name<input {...register("name", { required: true, minLength: 2 })} aria-invalid={!!errors.name} aria-describedby={errors.name ? "contact-name-error" : undefined} autoComplete="name" maxLength={100} />{errors.name && <span id="contact-name-error" role="alert">Enter your name.</span>}</label>
        <label>Email<input {...register("email", { required: true, pattern: /^\S+@\S+\.\S+$/ })} aria-invalid={!!errors.email} aria-describedby={errors.email ? "contact-email-error" : undefined} type="email" autoComplete="email" maxLength={254} />{errors.email && <span id="contact-email-error" role="alert">Enter a valid email.</span>}</label>
        <label>Organization<input {...register("company")} autoComplete="organization" maxLength={120} /></label>
        <label><b id="contact-website-label">Website</b><input {...register("website", {validate: validWebsite})} aria-labelledby="contact-website-label" aria-invalid={!!errors.website} aria-describedby={errors.website ? "contact-website-error" : undefined} type="url" inputMode="url" placeholder="https://" maxLength={300} />{errors.website && <span id="contact-website-error" role="alert">Use an HTTP or HTTPS URL without credentials.</span>}</label>
      </div>
      {kind === "contact_messages" && <label>Reason<select {...register("contact_reason")}><option value="request-assessment">Request an assessment</option><option value="discuss-implementation">Discuss implementation</option><option value="platform-integration">Platform integration</option><option value="media">Media enquiry</option><option value="general">General enquiry</option><option value="technical">Technical issue</option><option value="legal-privacy">Legal or privacy enquiry</option></select></label>}
      {topic && kind === "contact_messages" && <div className="qs045-contact-context" id="commercial-enquiry-context"><h3>{topic.title}</h3><p>{topic.guidance}</p></div>}
      <label>Tell us what you need<textarea {...register("message", { required: true, minLength: 10 })} aria-invalid={!!errors.message} aria-describedby={[errors.message ? "contact-message-error" : "", topic && kind === "contact_messages" ? "commercial-enquiry-context" : ""].filter(Boolean).join(" ") || undefined} rows={6} maxLength={2000} />{errors.message && <span id="contact-message-error" role="alert">Provide at least 10 characters.</span>}</label>
      <label className="honeypot" aria-hidden="true">Company site<input {...register("company_site")} tabIndex={-1} autoComplete="off" /></label>
      <IntakeChallenge key={challengeCycle} onToken={setChallenge}/><button className="button" type="submit" disabled={busy || !challenge}>{busy ? "Sending…" : kind === "implementation_applications" ? "Send for implementation review" : "Send enquiry"}</button>
      <p className="form-status" role="status" aria-live="polite">{status}</p>{failed && <a className="text-link" href="mailto:hello@quincestone.com">Email Quincestone →</a>}
    </form>}{saved && <><p className="form-status" role="status">{status} Reference: {saved.reference}</p><p>Quincestone can arrange the next step after review. <a href="mailto:hello@quincestone.com">Contact us</a>.</p></>}</>
  );
}
