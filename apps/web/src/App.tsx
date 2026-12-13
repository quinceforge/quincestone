import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./intelligence-demo.css";
import "./p3-marketing.css";
import "./legal.css";
import "./edge-assessment.css";
import "./assessment-intro.css";
import "./business-page.css";
import "./corporate-pillars.css";
import "./corporate-details.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Layout } from "./components/Layout";
import { ContentPage, type PageContent } from "./components/Page";
import { Home } from "./pages/Home";
import { ProductDiscovery } from "./pages/ProductDiscovery";
import { Pricing } from "./pages/Pricing";
import { Onboarding } from "./pages/Onboarding";
import { FormPage } from "./pages/Forms";
import { EdgeAssessment } from "./pages/EdgeAssessment";
import { BusinessPage } from "./pages/BusinessPage";
import { LegalHub, LegalPage, type LegalPageKind } from "./pages/LegalPage";
import { CorporatePillarPage } from "./pages/CorporatePillars";
import { CommercePage, DealPage, EdgePage } from "./pages/CorporateDetails";
import { AboutPage } from "./pages/About";
import { EcosystemPage } from "./pages/Ecosystem";
import { CustomersPage } from "./pages/Customers";
import { TrustPage } from "./pages/Trust";
import { ContactPage } from "./pages/Contact";
import { applySeo } from "./seo";

function NotFound() {
  const { pathname } = useLocation();
  useEffect(() => applySeo({ title: "Page not found | Quincestone", description: "This page does not exist on quincestone.com.", path: pathname, noindex: true }), [pathname]);
  return <section className="cx-pagehero cx-notfound"><div className="cx-container"><p className="cx-eyebrow">404 · Not found</p><h1 className="cx-display">This route is outside the map.</h1><p className="cx-lede">The page you asked for does not exist on quincestone.com. Products such as Shop and Account live on their own Quincestone domains.</p><div className="cx-actions"><Link className="cx-btn cx-btn--primary" to="/">Return home</Link><Link className="cx-btn cx-btn--secondary" to="/ecosystem">Find a product</Link></div></div></section>;
}

const DemoExperience = lazy(() => import("./pages/DemoExperience").then((module) => ({ default: module.DemoExperience })));
const DemoOperations = lazy(() => import("./pages/DemoOperations").then((module) => ({ default: module.DemoOperations })));

const pages: Record<string, PageContent> = {
  platform: { eyebrow: "ONE QUINCESTONE", title: "Discover. Build. Operate. Scale.", intro: "Quincestone connects demand, experience, intelligence, transaction, operations, outcomes, learning, and scale without pretending every step should be automated." },
  intelligence: { eyebrow: "INTELLIGENCE", title: "Understand before you act.", intro: "Quincestone turns incoming interaction into structured intent, context, qualification, and a traceable next-action decision." },
  knowledge: { eyebrow: "KNOWLEDGE", title: "Approved knowledge at the point of interaction.", intro: "Structure approved business information and operating boundaries so intelligence works from what the business actually knows." },
  policies: { eyebrow: "POLICIES", title: "Policy is authority.", intro: "Explicit business rules define what the organization allows and where human review is required." },
  workflows: { eyebrow: "WORKFLOWS", title: "Route qualified demand into governed work.", intro: "Move qualified interaction into defined workflows with ownership, escalation, review requirements, and controlled side effects." },
  escalations: { eyebrow: "HUMAN REVIEW", title: "Automation should know when to stop.", intro: "Surface ambiguous, sensitive, urgent, or policy-bound interactions for human judgment without losing the operational trace." },
  integrations: { eyebrow: "INTEGRATIONS", title: "Authority stays behind the boundary.", intro: "Operational systems connect through controlled server-side workflows. Browser code never receives arbitrary provider authority." },
  "workflow-routing": { eyebrow: "WORKFLOW ROUTING", title: "Every interaction enters the right workflow.", intro: "Route qualified demand by explicit business rules, ownership, escalation thresholds, and review requirements." },
  qualification: { eyebrow: "QUALIFICATION", title: "Collect only what the decision needs.", intro: "Structure fit, urgency, service area, risk, and customer context without collecting unnecessary information." },
  operations: { eyebrow: "OPERATIONS", title: "See why the system acted.", intro: "Inspect classifications, policy decisions, workflow state, knowledge references, and human-review requirements." },
  industries: { eyebrow: "SOLUTIONS", title: "Built for complex customer journeys.", intro: "Quincestone is suited to organizations where intent, urgency, location, qualification, policy, and human judgment shape the next action." },
  "industries/roofing": { eyebrow: "DEMONSTRATION / ROOFING", title: "From urgent damage to the correct response.", intro: "Northstone Roofing is fictional demonstration content, not customer evidence." },
  "industries/solar": { eyebrow: "DEMONSTRATION / SOLAR", title: "Qualify project context before the handoff.", intro: "A structured example of property, ownership, energy, readiness, and location signals." },
  "industries/dental": { eyebrow: "DEMONSTRATION / DENTAL", title: "Route patient intent with care.", intro: "A conceptual example of separating routine, urgent, cosmetic, and administrative needs." },
  "industries/professional-services": { eyebrow: "DEMONSTRATION / PROFESSIONAL SERVICES", title: "Turn ambiguous enquiries into structured briefs.", intro: "A conceptual example of clarifying matter type, timing, jurisdiction, fit, and human review." },
  process: { eyebrow: "IMPLEMENTATION", title: "Diagnose. Design. Govern. Operate.", intro: "Each implementation begins with the real interaction journey, business knowledge, policy, systems, and human responsibilities." },
  research: { eyebrow: "QUINCESTONE RESEARCH", title: "Explore the ideas behind better digital systems.", intro: "Quincestone research will share practical thinking on commerce, digital experience, business infrastructure, governed intelligence and the systems that help organizations progress. Only reviewed, attributable work will be published here." },
  careers: { eyebrow: "CAREERS AT QUINCESTONE", title: "Build useful things with purpose.", intro: "This is Quincestone’s official careers information page. Current vacancies will be published here when approved roles are open. For now, use the corporate contact page for general career enquiries; submitting an enquiry is not an application for an advertised role." },
};

export function App() {
  return <ErrorBoundary><Suspense fallback={<div className="loading" role="status">Loading…</div>}><Routes><Route element={<Layout />}><Route index element={<Home />} /><Route path="ecosystem" element={<EcosystemPage />} /><Route path="customers" element={<CustomersPage />} /><Route path="trust" element={<TrustPage />} /><Route path="legal" element={<LegalHub />} /><Route path="discover" element={<CorporatePillarPage pillar="discover" />} /><Route path="build" element={<CorporatePillarPage pillar="build" />} /><Route path="operate" element={<CorporatePillarPage pillar="operate" />} /><Route path="scale" element={<CorporatePillarPage pillar="scale" />} /><Route path="edge" element={<EdgePage />} /><Route path="commerce" element={<CommercePage />} /><Route path="deal" element={<DealPage />} /><Route path="about" element={<AboutPage />} /><Route path="product-discovery" element={<ProductDiscovery />} /><Route path="pricing" element={<Pricing />} /><Route path="onboarding" element={<Onboarding />} /><Route path="business" element={<BusinessPage />} /><Route path="assessment" element={<EdgeAssessment />} />{Object.entries(pages).map(([path, content]) => <Route key={path} path={path} element={<ContentPage {...content} />} />)}
    <Route path="demo" element={<Navigate to="/demo/experience" replace />} /><Route path="demo/experience" element={<DemoExperience />} /><Route path="demo/operations" element={<DemoOperations />} /><Route path="apply" element={<FormPage kind="implementation_applications" />} /><Route path="contact" element={<ContactPage />} />{(["privacy", "terms", "cookies", "security"] as LegalPageKind[]).map((kind) => <Route key={kind} path={kind} element={<LegalPage kind={kind} />} />)}<Route path="*" element={<NotFound />} /></Route></Routes></Suspense></ErrorBoundary>;
}
