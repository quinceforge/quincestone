"use server";
import { revalidatePath } from "next/cache";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceClient } from "@/lib/commerce";
import { parseOperationsCommand } from "@/lib/operations-command";

// Commands run with the operator's own session so the database attributes and
// authorizes them; the service-role client is used only for reads.
export async function runOperationsCommand(form: FormData): Promise<void> {
  await requirePlatformRole("operator");
  const command = parseOperationsCommand(form);
  const client = await createCommerceClient();
  const { error } = await client.rpc(command.name, command.args);
  if (error) {
    if (error.code === "40001") throw new Error("The record changed since this page loaded. Reload before acting.");
    if (error.code === "42501") throw new Error("Platform operations authority is required for this command.");
    throw new Error("The command was not confirmed by the commerce authority. Reload and inspect the record before retrying.");
  }
  revalidatePath("/commerce/operations");
  revalidatePath("/commerce");
}
