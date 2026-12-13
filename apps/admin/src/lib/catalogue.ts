import { collectionLabel } from "@quincestone/types/catalogue-taxonomy";

/**
 * Admin label for a stored collection key, legacy or canonical: "LIVING / PET",
 * "DRIVE", or "UNCLASSIFIED". The stored key itself is never rewritten here; the
 * database owns which keys are accepted.
 */
export function adminCollectionLabel(collection: string | null | undefined): string {
  return collectionLabel(collection).toUpperCase();
}
