import { createClient } from "@/lib/supabase/server";
import { getAuthorizedBusinessBySlug } from "./account-businesses";
import { getBusinessContext } from "./business-context";
import { canManageBusinessContext } from "./business-context-contract";
import { parseStorefrontDraft } from "./storefront-draft-contract";

export function storefrontDraftsEnabled() {
  return process.env.QS_STOREFRONT_DRAFTS_ENABLED === "true";
}

const columns = "revision, template, headline, introduction, created_at";

export async function getStorefrontStudio(slug: string) {
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority) return { kind: "denied" } as const;
  if (!storefrontDraftsEnabled()) return { kind: "disabled" } as const;
  const business = { name: authority.workspace.name, slug: authority.workspace.slug };
  const canEdit = canManageBusinessContext(authority.role);
  const context = await getBusinessContext(authority.workspace.id);
  if (!context) return { kind: "setup-required", business, canEdit } as const;
  const supabase = await createClient();
  const { data, error } = await supabase.from("workspace_storefront_revisions")
    .select(columns).eq("workspace_id", authority.workspace.id).order("revision", { ascending: false }).limit(20);
  if (error) throw new Error("Storefront drafts could not be loaded.");
  return {
    kind: "ready", business, canEdit,
    profile: { description: context.description, offerings: context.offerings as string[] },
    revisions: data ?? [],
  } as const;
}

export async function saveStorefrontDraft(slug: string, form: FormData) {
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority || !canManageBusinessContext(authority.role)) return { kind: "denied" } as const;
  if (!storefrontDraftsEnabled()) return { kind: "disabled" } as const;
  if (!await getBusinessContext(authority.workspace.id)) return { kind: "setup-required" } as const;
  let draft;
  try { draft = parseStorefrontDraft(form); }
  catch { return { kind: "invalid" } as const; }
  const supabase = await createClient();
  const { data, error } = await supabase.from("workspace_storefront_revisions").insert({
    workspace_id: authority.workspace.id,
    revision: draft.expectedRevision + 1,
    template: draft.template,
    headline: draft.headline,
    introduction: draft.introduction,
  }).select("revision").single();
  if (error?.code === "23505" || error?.code === "40001") return { kind: "conflict" } as const;
  if (error?.code === "42501") return { kind: "denied" } as const;
  if (error || !data || data.revision !== draft.expectedRevision + 1) return { kind: "unavailable" } as const;
  return { kind: "saved", revision: data.revision } as const;
}
