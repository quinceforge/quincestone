"use server";
import { revalidatePath } from "next/cache";
import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient,createCommerceClient } from "@/lib/commerce";
import { imageExtensions, matchesImageHeader, MAX_MEDIA_BYTES, MAX_MEDIA_FILES, PRIVATE_MEDIA_BUCKET, uuidPattern } from "@/lib/private-media";

export async function uploadProductMedia(formData:FormData):Promise<void> {
  await requirePlatformRole("operator");
  const productId=String(formData.get("productId")??""),mediaType=String(formData.get("mediaType")??"product");
  const alt=String(formData.get("alt")??"").trim();
  const files=formData.getAll("files").filter((v):v is File=>v instanceof File&&v.size>0);
  if (!uuidPattern.test(productId) || !["product", "detail", "demonstration", "lifestyle"].includes(mediaType)
      || !alt || alt.length > 250 || files.length < 1 || files.length > MAX_MEDIA_FILES) {
    throw new Error("Select up to 12 images and provide accurate alternative text.");
  }
  for (const file of files) {
    if (!Object.hasOwn(imageExtensions, file.type) || file.size > MAX_MEDIA_BYTES) {
      throw new Error(`Unsupported image type or size for ${file.name}.`);
    }
    const preview = file.type === "image/avif" ? file : file.slice(0, 16);
    if (!matchesImageHeader(new Uint8Array(await preview.arrayBuffer()), file.type)) {
      throw new Error(`Unsupported image type or size for ${file.name}.`);
    }
  }

  const service = createCommerceAuthorityClient();
  const client = await createCommerceClient();
  const { data: product, error } = await service.from("commerce_products")
    .select("id,updated_at,publication_state,merchandising_status,lifecycle_status").eq("id", productId).maybeSingle();
  if (error || !product || product.publication_state !== "private" || !["draft", "ready"].includes(product.merchandising_status)
      || ["active", "paused", "archived", "rejected"].includes(product.lifecycle_status)) {
    throw new Error("Only private editable products can receive media.");
  }

  const bucket = service.storage.from(PRIVATE_MEDIA_BUCKET);
  const assets: { id: string; path: string }[] = [];
  for (const file of files) {
    const id = crypto.randomUUID();
    const path = `private/${productId}/${id}.${imageExtensions[file.type]}`;
    const upload = await bucket.upload(path, file, { contentType: file.type, upsert: false });
    if (upload.error) {
      await bucket.remove([...assets.map(asset => asset.path), path]);
      throw new Error("Private image upload failed.");
    }
    assets.push({ id, path });
  }
  const result = await client.rpc("commerce_record_private_media_batch", {
    target_product: productId, expected_version: product.updated_at, target_type: mediaType, target_alt: alt, assets,
  });
  if (result.error || result.data !== true) {
    // A PostgreSQL rejection confirms rollback. Keep objects private on ambiguous HTTP or transport failure.
    if (["22023", "23505", "23514", "PT409", "40001", "42501"].includes(result.error?.code ?? "")) {
      await bucket.remove(assets.map(asset => asset.path));
    }
    throw new Error("Media records were not confirmed. Reload the product and inspect the private uploads before retrying.");
  }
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
