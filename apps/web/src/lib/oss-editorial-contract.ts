/** QS-OSS-APP-WEB-002: CMS-neutral corporate editorial contract.
 * Payload is a candidate authoring backend, not a replacement for apps/web.
 * No external service, credentials, or upstream code are used.
 */
export type EditorialEntry = {
  slug: string; title: string; summary: string; state: "draft" | "review" | "published";
  canonicalPath: string; approvedBy: string | null;
};
export function publicEditorial(entry: EditorialEntry): { path: string; title: string; summary: string } | null {
  if (entry.state !== "published" || !entry.approvedBy?.trim()) return null;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug)) throw new Error("Invalid slug");
  if (entry.canonicalPath !== `/insights/${entry.slug}`) throw new Error("Invalid canonical path");
  if (!entry.title.trim() || !entry.summary.trim()) throw new Error("Incomplete editorial content");
  return { path: entry.canonicalPath, title: entry.title.trim(), summary: entry.summary.trim() };
}
