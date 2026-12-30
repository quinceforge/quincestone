// Public context only. Never accept a free-form query value as a submission or authority.
const topics = {
  sourcing: { title: "Product sourcing enquiry", guidance: "Describe the product category, intended use, approximate quantity and delivery context. Availability and terms require review.", reason: "general" },
  partnership: { title: "Partnership enquiry", guidance: "Describe the proposed relationship, relevant capabilities and intended outcome. No partnership or supplier approval is implied.", reason: "general" },
  proposal: { title: "Commercial proposal", guidance: "Describe the requirement, expected deliverables, timing and constraints. Scope and terms must be agreed before a commitment.", reason: "discuss-implementation" },
} as const;
export type CommercialTopic = (typeof topics)[keyof typeof topics];
export function commercialTopic(value: string | null): CommercialTopic | undefined {
  if (value && Object.prototype.hasOwnProperty.call(topics, value)) return topics[value as keyof typeof topics];
}
