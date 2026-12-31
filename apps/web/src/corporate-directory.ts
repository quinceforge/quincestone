// Public Corporate destinations. Transactional and sandbox routes are intentionally excluded from indexing.
export type Destination = { label: string; to: string; description: string; external?: boolean };
export type Group = { label: string; items: Destination[] };
const destination = (label: string, to: string, description: string, external = false): Destination => ({label,to,description,external});
export const groups: Group[] = [
  {label:"Platform",items:[
    destination("Overview","/platform","How Quincestone connects technology, commerce and business."),
    destination("Discover","/discover","Understand demand and customer opportunities."),
    destination("Build","/build","Create useful digital infrastructure."),
    destination("Operate","/operate","Coordinate work with clear responsibility."),
    destination("Scale","/scale","Learn from evidence and improve.") ]},
  {label:"Solutions",items:[
    destination("Business","/business","Websites, commerce, digital presence and business services."),
    destination("Edge","/edge","Customer intelligence, policy and governed decisions."),
    destination("Industries","/industries","Explore practical industry applications."),
    destination("Implementation","/process","From discovery and scope to verified delivery.") ]},
  {label:"Commerce",items:[
    destination("Commerce overview","/commerce","Product discovery and commercial standards."),
    destination("Shop","https://shop.quincestone.com","Explore available products in the dedicated Shop.",true),
    destination("Deals","/deal","Discuss structured commercial proposals."),
    destination("Opportunities","/opportunities","Explore sourcing and partnership enquiries.") ]},
  {label:"Company",items:[
    destination("About","/about","Purpose, commitments and operating principles."),
    destination("Research","/research","Ideas and reviewed publications."),
    destination("Security","/security","Security and responsibility."),
    destination("Careers","/careers","Working principles and approved opportunities."),
    destination("Contact","/contact","Discuss your business, product or partnership needs.") ]}
];
export const capabilities: Destination[] = [
  destination("Intelligence","/intelligence","Understand intent and context."),
  destination("Knowledge","/knowledge","Maintain approved information."),
  destination("Policies","/policies","Set responsibility and authority."),
  destination("Workflows","/workflows","Connect requests to owned work."),
  destination("Human review","/escalations","Handle exceptions and review decisions."),
  destination("Integrations","/integrations","Connect authorized systems."),
  destination("Workflow routing","/workflow-routing","Route qualified requests."),
  destination("Qualification","/qualification","Collect relevant information."),
  destination("Operations","/operations","Inspect tasks, decisions and outcomes.")
];
export const industries: Destination[] = [
  destination("Roofing","/industries/roofing","Illustrative service intake and dispatch."),
  destination("Solar","/industries/solar","Illustrative project qualification."),
  destination("Dental","/industries/dental","Illustrative administrative intake."),
  destination("Professional services","/industries/professional-services","Illustrative client intake and review.")
];
export const legal: Destination[] = [
  destination("Privacy","/privacy","Information handling and privacy."),
  destination("Terms","/terms","Terms of use."),
  destination("Cookies","/cookies","Cookies and browser storage.")
];
export const publicDestinations = [
  destination("Home","/","Quincestone corporate home."),
  ...groups.flatMap(group => group.items), ...capabilities, ...industries, ...legal,
  destination("Assessment","/assessment","Find the right starting point."),
  destination("Product discovery","/product-discovery","Get a recommendation based on your needs."),
  destination("Implementation enquiry","/apply","Propose a project for review.")
];
export const searchDestinations = [...publicDestinations,
  destination("Interactive demonstration","/demo/experience","Explore a fictional governed customer request."),
  destination("Operations demonstration","/demo/operations","Inspect fictional decision traces.")
];
