import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { getBusinessContext } from "./business-context";
import { canManageBusinessContext } from "./business-context-contract";

/**
 * Private, read-only projection of the canonical Business profile.
 * Not a public catalogue, publication record, merchant entitlement or sale.
 */
export async function getStorefrontPreview(slug: string) {
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority) return { kind: "denied" } as const;

  const business = { name: authority.workspace.name, slug: authority.workspace.slug };
  const canEdit = canManageBusinessContext(authority.role);
  const context = await getBusinessContext(authority.workspace.id);
  if (!context) return { kind: "setup-required", business, canEdit } as const;

  // Explicit projection: never include customer targeting, private workspace IDs,
  // supplier data, credentials or an inferred publication status.
  return {
    kind: "preview",
    business,
    canEdit,
    description: context.description,
    offerings: context.offerings,
    region: context.operating_region,
  } as const;
}
