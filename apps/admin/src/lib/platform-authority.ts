import { createAdminServerClient } from "@/lib/supabase/server";
import { authorityCode, decidePlatformAccess, type PlatformAccess, type PlatformAuthorityCode, type PlatformRole } from "@/lib/platform-access";

export type { PlatformRole };

export class PlatformAuthorityError extends Error {
  constructor(readonly code: PlatformAuthorityCode) {
    super(code);
    this.name = "PlatformAuthorityError";
  }
}

// Asks the database, as the signed-in identity, for its own platform authority. Any
// configuration, network or RPC failure resolves to forbidden.
async function readPlatformAccess(required: PlatformRole) {
  try {
    const supabase = await createAdminServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return { user: null, access: { status: "unauthenticated" } as PlatformAccess };
    const { data, error } = await supabase.rpc("platform_session_authority");
    return { user, access: decidePlatformAccess({ authenticated: true, authority: error ? null : data }, required) };
  } catch {
    return { user: null, access: { status: "forbidden" } as PlatformAccess };
  }
}

export async function resolvePlatformAccess(required: PlatformRole = "operator") {
  return (await readPlatformAccess(required)).access;
}

// Throws PlatformAuthorityError (message Unauthenticated, MfaRequired or Forbidden) unless the
// caller holds the required role in an aal2 session.
export async function requirePlatformRole(required: PlatformRole = "admin") {
  const { user, access } = await readPlatformAccess(required);
  const code = authorityCode(access);
  if (code || access.status !== "authorized" || !user) throw new PlatformAuthorityError(code ?? "Forbidden");
  return { user, role: access.role };
}

export async function recordPlatformAudit(input: {
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const supabase = await createAdminServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new PlatformAuthorityError("Unauthenticated");
  const { data, error } = await supabase.rpc("record_platform_audit", {
    target_actor: user.id,
    target_action: input.action,
    target_resource_type: input.resourceType,
    target_resource_id: input.resourceId ?? null,
    target_metadata: input.metadata ?? {},
  });
  if (error) throw new Error("Audit recording failed");
  return data as string;
}
