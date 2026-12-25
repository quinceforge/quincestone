"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceClient } from "@/lib/commerce";
import { parseProductDraft } from "@/lib/product-draft";

export async function createProductDraft(_previous: { error: string }, form: FormData): Promise<{error: string}> {
  try { await requirePlatformRole("operator"); }
  catch { return { error: "Platform operator authority is required." }; }
  let draft;
  try { draft = parseProductDraft(form); }
  catch (error) { return { error: error instanceof Error ? error.message : "Invalid draft." }; }
  let productId: string;
  try {
    const supabase = await createCommerceClient();
    const { data, error } = await supabase.rpc("commerce_create_product_draft", draft);
    if (error?.code === "23505") return { error: "A product slug or SKU already exists. Check the product list before retrying." };
    if (error || typeof data !== "string" || !/^[0-9a-f-]{36}$/i.test(data))
      return { error: "Draft creation could not be confirmed. Check the product list before retrying." };
    productId = data;
  } catch { return { error: "Draft creation could not be confirmed. Check the product list before retrying." }; }
  revalidatePath("/commerce");
  redirect(`/commerce/products/${productId}`);
}
