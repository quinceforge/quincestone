// Recommendations are local guidance only, not qualification or execution authority.
const goals: Record<string, { title: string; to: string; detail: string }> = {
  "More qualified enquiries": { title: "Discover", to: "/discover", detail: "Understand demand and improve the first customer interaction." },
  "Faster response and routing": { title: "Operate", to: "/operate", detail: "Map ownership, routing and response responsibilities." },
  "A clearer buying journey": { title: "Build", to: "/build", detail: "Connect product discovery, enquiry and transaction requirements." },
  "Better operational control": { title: "Scale", to: "/scale", detail: "Make work visible and improve from real outcomes." },
};
const journeys: Record<string, string> = {
  "Website or first interaction": "Review the digital front door and the first useful customer action.",
  "Qualification and handoff": "Define the information needed and who owns the handoff.",
  "Checkout or transaction": "Review the transaction path, payment readiness and fulfillment responsibilities.",
  "After the customer says yes": "Map the delivery, follow-up and evidence of completion.",
};
const boundaries: Record<string, string> = {
  "High-risk decisions": "Keep high-risk decisions with an authorized reviewer.",
  "Exceptions to policy": "Route exceptions to a person who can approve or reject them.",
  "Sensitive customer situations": "Keep sensitive situations under appropriate human review.",
  "Anything consequential": "Require explicit human authorization for consequential actions.",
};
export function recommendDiscovery(problem: string, journey: string, boundary: string) {
  const goal = goals[problem];
  if (!goal || !journeys[journey] || !boundaries[boundary]) return null;
  return { ...goal, journey: journeys[journey], boundary: boundaries[boundary] };
}
