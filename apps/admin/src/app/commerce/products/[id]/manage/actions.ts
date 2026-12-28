"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceClient } from "@/lib/commerce";
import { parseCatalogCommand } from "@/lib/catalog-command";

export async function runCatalogCommand(_previous:{error:string}, form:FormData):Promise<{error:string}> {
  let command;
  try { command=parseCatalogCommand(form); }
  catch(error) { return {error:error instanceof Error ? error.message : "Invalid command."}; }
  try { await requirePlatformRole(command.admin ? "admin" : "operator"); }
  catch { return {error:"Required platform authority is unavailable."}; }
  try {
    const supabase=await createCommerceClient();
    const {data,error}=await supabase.rpc(command.name,command.args);
    if (error?.code==="PT409" || error?.code==="40001") return {error:"Product changed. Reload before retrying."};
    if (error?.code==="23514") return {error:"Publication gates are incomplete. Verify supplier, content, QA, media and SKU evidence."};
    if (error?.code==="23505") return {error:"That SKU or supplier record already exists."};
    if (error || (data!==true && !(command.name==="commerce_save_private_variant" && typeof data==="string"))) return {error:"The change could not be confirmed. Reload and inspect before retrying."};
  } catch { return {error:"The change could not be confirmed. Reload and inspect before retrying."}; }
  const path=`/commerce/products/${command.args.target_product}`;
  revalidatePath("/commerce"); revalidatePath(path); revalidatePath(path+"/manage");
  redirect(path+"/manage");
}
