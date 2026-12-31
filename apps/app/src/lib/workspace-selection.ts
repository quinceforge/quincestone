/** Explicit tenant selection is required when the identity belongs to multiple workspaces. */
export function resolveUnscopedWorkspace<T>(memberships: readonly T[] | null | undefined): T | null {
  return memberships?.length === 1 ? memberships[0] : null;
}

export function unscopedBusinessDestination(count: number): "onboarding" | "directory" | "workspace" {
  if (count === 0) return "onboarding";
  if (count > 1) return "directory";
  return "workspace";
}
