export const businessTools = [
  { path: "interactions", label: "Interactions", description: "Record customer enquiries and follow their status." },
  { path: "reviews", label: "Human review", description: "Review proposed actions and record decisions." },
  { path: "traces", label: "Traces", description: "Inspect the decisions recorded by Edge." },
  { path: "operations", label: "Operational signals", description: "See recorded alerts and their status." },
  { path: "knowledge", label: "Knowledge", description: "Manage approved business information." },
  { path: "policies", label: "Policies", description: "Set the rules Edge uses to make decisions." },
  { path: "workflows", label: "Workflows", description: "Inspect how recent enquiries were routed." },
  { path: "integrations", label: "Integrations", description: "Manage approved website installations." },
  { path: "settings", label: "Business settings", description: "Review the business profile and team access." },
] as const;

/** Customer-oriented destinations backed by existing authorized Business routes.
 * Commerce & Finance remains unavailable until its transaction contracts are verified. */
export function businessPrimaryNavigation(slug: string) {
  return [
    { label: "Overview", href: businessPath(slug) },
    { label: "Customers", href: businessPath(slug, "interactions") },
    { label: "Work", href: businessPath(slug, "inbox") },
    { label: "Intelligence", href: businessPath(slug, "knowledge") },
    { label: "Settings", href: businessPath(slug, "settings") },
    { label: "All tools", href: businessPath(slug, "tools") },
  ];
}

export function businessPath(slug: string, page?: string) {
  return `/business/${encodeURIComponent(slug)}${page ? `/${page}` : ""}`;
}

/** Tool detail pages are siblings of /tools, but belong to that navigation item. */
export function isBusinessToolPath(pathname: string, slug: string) {
  return businessTools.some(({ path }) => pathname === businessPath(slug, path));
}

export function workspaceApiPath(path: string, slug?: string) {
  return slug === undefined ? path : `${path}?${new URLSearchParams({ workspace: slug })}`;
}
