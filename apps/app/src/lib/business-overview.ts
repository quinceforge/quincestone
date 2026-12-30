import { getBusinessContext } from "./business-context";
import { createClient } from "./supabase/server";

const reviewStatuses = ["pending", "in_review"];
const openEnquiryStatuses = ["received", "qualifying", "qualified", "routed", "in_progress", "escalated"];
const enquiryStatusLabels: Record<string, string> = {
  received: "Received",
  qualifying: "Qualifying",
  qualified: "Qualified",
  routed: "Routed",
  in_progress: "In progress",
  completed: "Completed",
  escalated: "Escalated",
  failed: "Failed",
};

export function enquiryStatusLabel(status: string) {
  return enquiryStatusLabels[status] ?? "Status unavailable";
}

export function businessActivityDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(new Date(value)) + " UTC";
}

export async function getBusinessOverview(workspaceId: string) {
  const supabase = await createClient();
  const [profile, enquiries, reviews, recent, edge] = await Promise.all([
    getBusinessContext(workspaceId).then(
      (context) => context ? "ready" as const : "missing" as const,
      () => "unavailable" as const,
    ),
    supabase.from("interactions").select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId).in("status", openEnquiryStatuses),
    supabase.from("human_reviews").select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId).in("status", reviewStatuses),
    supabase.from("interactions").select("id, source, status, created_at")
      .eq("workspace_id", workspaceId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(5),
    supabase.from("edge_installations").select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId).eq("status", "active"),
  ]);

  return {
    profile,
    openEnquiries: enquiries.error ? null : enquiries.count,
    pendingReviews: reviews.error ? null : reviews.count,
    recentEnquiries: recent.error ? null : recent.data,
    activeInstallations: edge.error ? null : edge.count,
  };
}

export async function getBusinessInbox(workspaceId: string) {
  const supabase = await createClient();
  const [enquiries, reviews] = await Promise.all([
    supabase.from("interactions").select("id, source, status, message, created_at")
      .eq("workspace_id", workspaceId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(25),
    supabase.from("human_reviews").select("id, status, reason, created_at")
      .eq("workspace_id", workspaceId).in("status", reviewStatuses)
      .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(25),
  ]);

  return {
    enquiries: enquiries.error ? null : enquiries.data,
    reviews: reviews.error ? null : reviews.data,
  };
}
