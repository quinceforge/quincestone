"use server";
import { revalidatePath } from "next/cache";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient,createCommerceClient } from "@/lib/commerce";
import { imageExtensions, matchesImageHeader, MAX_MEDIA_BYTES, PRIVATE_MEDIA_BUCKET, uuidPattern } from "@/lib/private-media";

export async function uploadProductMedia(formData:FormData):Promise<void> {
  await requirePlatformRole("operator");
  const productId=String(formData.get("productId")??""),mediaType=String(formData.get("mediaType")??"product");
  const alt=String(formData.get("alt")??"").trim();
  const files=formData.getAll("files").filter((v):v is File=>v instanceof File&&v.size>0);
  if(!uuidPattern.test(productId)||!["product","detail","demonstration","lifestyle"].includes(mediaType)||!alt||alt.length>250||files.length!==1)throw new Error("Select one image and provide accurate alternative text.");
  const file=files[0],ext=imageExtensions[file.type];
  if(!ext||file.size>MAX_MEDIA_BYTES||!matchesImageHeader(new Uint8Array(await file.slice(0,16).arrayBuffer()),file.type))throw new Error("The image type or size is unsupported.");
  const service=createCommerceAuthorityClient(),client=await createCommerceClient();
  const {data:product,error}=await service.from("commerce_products").select("id,updated_at,publication_state,merchandising_status,lifecycle_status").eq("id",productId).maybeSingle();
  if(error||!product||product.publication_state!=="private"||!["draft","ready"].includes(product.merchandising_status)||["active","paused","archived","rejected"].includes(product.lifecycle_status))throw new Error("Only private editable products can receive media.");
  const id=crypto.randomUUID(),path=`private/${productId}/${id}.${ext}`;
  const upload=await service.storage.from(PRIVATE_MEDIA_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
  if(upload.error)throw new Error("Private image upload failed.");
  // If RPC result is uncertain, do not delete: the transaction may have committed.
  // Orphans remain private and must be reconciled by an operator.
  const result=await client.rpc("commerce_record_private_media",{target_product:productId,expected_version:product.updated_at,target_media:id,target_path:path,target_type:mediaType,target_alt:alt});
  if(result.error||result.data!==true)throw new Error("Media record was not confirmed. Inspect private storage and product records before retrying.");
  revalidatePath("/commerce/media");revalidatePath(`/commerce/products/${productId}`);revalidatePath(`/commerce/products/${productId}/manage`);
}

export async function reviewProductMedia(productId:string,mediaId:string,form:FormData):Promise<void> {
  await requirePlatformRole("admin");
  const decision=String(form.get("decision")??""),evidence=String(form.get("evidence")??"").trim(),version=String(form.get("version")??"");
  if(!uuidPattern.test(productId)||!uuidPattern.test(mediaId)||!["approve","reject","restrict","unpublish"].includes(decision)||evidence.length<10||evidence.length>2000||!Number.isFinite(Date.parse(version)))throw new Error("A valid decision, version and review evidence are required.");
  const client=await createCommerceClient();
  const {data,error}=await client.rpc("commerce_review_private_media",{target_product:productId,expected_version:version,target_media:mediaId,target_decision:decision,evidence_note:evidence});
  if(error||data!==true)throw new Error("Media review could not be confirmed. Reload the evidence before retrying.");
  revalidatePath("/commerce/media");revalidatePath(`/commerce/products/${productId}`);revalidatePath(`/commerce/products/${productId}/manage`);
}
