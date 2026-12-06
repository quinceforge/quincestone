"use server";
import { redirect } from "next/navigation";
import { selectWorkspace } from "@/lib/workspace-context";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Binds this session to the chosen business; the database decides if it may. */
export async function openBusinessAction(form: FormData) {
  const id = String(form.get("workspace_id") ?? "");
  if (!UUID.test(id)) redirect("/account/businesses?notice=unavailable");
  const workspace = await selectWorkspace(id);
  redirect(workspace ? `/business/${encodeURIComponent(workspace.slug)}` : "/account/businesses?notice=unavailable");
}
