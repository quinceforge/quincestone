import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";

export const CUSTOMER_PAGE_SIZE = 50;
export type BusinessCustomer = { id: string; full_name: string; email: string | null };

export type CustomerDirectory =
  | { status: "denied" }
  | { status: "unavailable"; workspaceName: string }
  | { status: "ready"; workspaceName: string; customers: BusinessCustomer[]; total: number; page: number };

export function normalizeCustomerPage(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,3}$/.test(value)) return 1;
  return Number(value);
}

export async function getBusinessCustomerDirectory(slug: string, requestedPage: string | string[] | undefined): Promise<CustomerDirectory> {
  const authority = await getAuthorizedBusinessBySlug(slug);
  if (!authority) return { status: "denied" };
  const workspaceName = authority.workspace.name;
  const page = normalizeCustomerPage(requestedPage);
  const start = (page - 1) * CUSTOMER_PAGE_SIZE;
  const supabase = await createClient();
  const { data, count, error } = await supabase.from("customers")
    .select("id,full_name,email", { count: "exact" })
    .eq("workspace_id", authority.workspace.id)
    .order("full_name")
    .order("id")
    .range(start, start + CUSTOMER_PAGE_SIZE - 1);
  if (error || count === null || !data) return { status: "unavailable", workspaceName };
  return { status: "ready", workspaceName, customers: data, total: count, page };
}
