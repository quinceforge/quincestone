type Action = { label: string; to: string };
type Journey = { family: "lifecycle" | "capability" | "industry" | "company"; primary: Action; secondary: Action };
const action = (label: string, to: string): Action => ({ label, to });
const review = action("Discuss your implementation", "/apply");
const assess = action("Start an assessment", "/assessment");
const demo = action("Try the fictional demonstration", "/demo/experience");
const edge = action("Explore Edge", "/edge");
export const corporateJourneys: Record<string, Journey> = {
  platform: { family: "lifecycle", primary: action("Find your starting point", "/product-discovery"), secondary: action("Explore Business", "/business") },
  intelligence: { family: "capability", primary: demo, secondary: edge },
  knowledge: { family: "capability", primary: action("Explore policy and authority", "/policies"), secondary: edge },
  policies: { family: "capability", primary: action("Explore human review", "/escalations"), secondary: demo },
  workflows: { family: "capability", primary: action("Explore workflow routing", "/workflow-routing"), secondary: review },
  escalations: { family: "capability", primary: action("Inspect a fictional decision", "/demo/operations"), secondary: action("Review security principles", "/security") },
  integrations: { family: "capability", primary: review, secondary: action("Understand implementation", "/process") },
  "workflow-routing": { family: "capability", primary: demo, secondary: action("Explore qualification", "/qualification") },
  qualification: { family: "capability", primary: demo, secondary: assess },
  operations: { family: "capability", primary: action("Inspect demo operations", "/demo/operations"), secondary: action("Explore workflows", "/workflows") },
  industries: { family: "industry", primary: assess, secondary: action("Explore industry examples", "/industries/roofing") },
  "industries/roofing": { family: "industry", primary: demo, secondary: assess },
  "industries/solar": { family: "industry", primary: assess, secondary: action("Explore qualification", "/qualification") },
  "industries/dental": { family: "industry", primary: review, secondary: action("Review privacy", "/privacy") },
  "industries/professional-services": { family: "industry", primary: review, secondary: action("Understand implementation", "/process") },
  process: { family: "lifecycle", primary: review, secondary: assess },
  research: { family: "company", primary: action("Explore our approach", "/platform"), secondary: action("Contact Quincestone", "/contact") },
  careers: { family: "company", primary: action("Ask about careers", "/contact"), secondary: action("Learn about Quincestone", "/about") },
};
