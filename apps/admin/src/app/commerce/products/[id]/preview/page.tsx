import { normalizeDraftDepartment } from "@/lib/product-draft";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createCommerceAuthorityClient } from "@/lib/commerce";
import { requirePlatformRole } from "@/lib/platform-authority";
import { isPrivateMediaPath, uuidPattern } from "@/lib/private-media";

export const dynamic = "force-dynamic";

export default async function DraftPreview({ params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePlatformRole("operator");
  } catch {
    notFound();
  }

  const { id } = await params;
  if (!uuidPattern.test(id)) notFound();
  const db = createCommerceAuthorityClient();
  const { data: product, error } = await db.from("commerce_products")
    .select("name,description,collection").eq("id", id).eq("publication_state", "private").maybeSingle();
  if (error) throw new Error("Draft preview could not be loaded.");
  if (!product) notFound();

  const [content, variants, media] = await Promise.all([
    db.from("commerce_product_content").select("headline,subheadline,short_description").eq("product_id", id).maybeSingle(),
    db.from("commerce_variants").select("id,sku,status,price_amount,currency").eq("product_id", id).neq("status", "archived").order("sku"),
    db.from("commerce_product_media").select("id,storage_path,alt_text").eq("product_id", id).order("sort_order"),
  ]);
  if (content.error || variants.error || media.error) throw new Error("Draft preview could not be loaded.");

  return <main className="main"><div className="content catalog-manage">
    <Link className="text-link" href={`/commerce/products/${id}/manage`}>← Manage product</Link>
    <p className="eyebrow">Private draft preview / {(normalizeDraftDepartment(product.collection)?.label ?? "Unclassified").toUpperCase()}</p>
    <h1>{content.data?.headline || product.name}</h1>
    {content.data?.subheadline && <p className="lede">{content.data.subheadline}</p>}
    <p>{content.data?.short_description || product.description}</p>
    <section className="section">
      <h2>Variants and proposed prices</h2>
      {variants.data.length ? <dl className="catalog-review-list">{variants.data.map(variant => <div key={variant.id}>
        <dt>{variant.sku}</dt>
        <dd>{variant.price_amount === null ? "Price pending" : new Intl.NumberFormat("en-NG", {
          style: "currency", currency: variant.currency,
        }).format(variant.price_amount / 100)}</dd>
        <dd>{variant.status === "active" ? "Active on publication" : "Draft"}</dd>
      </div>)}</dl> : <p>No variants have been added.</p>}
    </section>
    <section className="section">
      <h2>Staged imagery</h2>
      <div className="commerce-media-row">{media.data.filter(asset => isPrivateMediaPath(asset.storage_path, id, asset.id)).map(asset =>
        <div className="commerce-media-preview" key={asset.id}>
          {/* All staged images use the authenticated preview route. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/media-preview/${asset.id}`} alt={asset.alt_text || product.name} />
        </div>
      )}</div>
    </section>
  </div></main>;
}
