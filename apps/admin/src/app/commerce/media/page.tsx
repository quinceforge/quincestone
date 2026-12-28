import { requirePlatformRole } from "@/lib/platform-authority";
import { createCommerceAuthorityClient } from "@/lib/commerce";
import { reviewProductMedia, uploadProductMedia } from "../products/[id]/actions";

export const dynamic = "force-dynamic";

function status(value: unknown) { return typeof value === "string" ? value.toUpperCase().replaceAll("_", " ") : value === true ? "PASSED" : "BLOCKED"; }

export default async function CommerceMediaPage() {
  try { await requirePlatformRole("operator"); } catch { return <main className="main"><div className="content"><div className="eyebrow">COMMERCE / AUTHORITY REQUIRED</div><h1>Media operations are fail-closed.</h1><p className="lede">Sign in with an authorized Quincestone operations identity.</p></div></main>; }
  let admin=false;try{await requirePlatformRole("admin");admin=true;}catch{}
  const supabase = createCommerceAuthorityClient();
  const [{ data: products,error:productError }, { data: media,error:mediaError }] = await Promise.all([
    supabase.from("commerce_products").select("id,name,slug,lifecycle_status,merchandising_status,publication_state,updated_at").order("name"),
    supabase.from("commerce_product_media").select("id,product_id,asset_url,media_type,source,rights_status,verification_status,publication_status,publication_permission,sku_association,sort_order,storage_path,products:commerce_products(name,slug)").order("created_at", { ascending: false }),
  ]);

  if(productError||mediaError)return <main className="main"><div className="content"><h1>Media evidence unavailable.</h1><p role="alert">Records could not be loaded. Changes are disabled.</p></div></main>;
  return <main className="main"><div className="content">
    <div className="header"><div><div className="eyebrow">COMMERCE / MEDIA</div><h1>Product image operations.</h1><p className="lede">Upload actual product imagery to private storage. Review rights and fidelity before approval. Existing public assets require separate reconciliation.</p></div><div className="status"><div className="status-label">Assets</div><div className="status-value">{media?.length ?? 0}</div></div></div>

    <section className="section commerce-table">
      <div className="section-heading"><div><div className="eyebrow">UPLOAD</div><h2>Upload images for private review.</h2><p className="lede">JPEG, PNG, WebP or AVIF · Up to 12 files, 8 MB per file. Hosting request limits may be lower.</p></div></div>
      <form action={uploadProductMedia} className="commerce-media-upload">
        <label><span>Product</span><select name="productId" required defaultValue=""><option value="" disabled>Select a product</option>{products?.filter(p=>p.publication_state==="private"&&["draft","ready"].includes(p.merchandising_status)&&!["active","paused","archived","rejected"].includes(p.lifecycle_status)).map((product) => <option key={product.id} value={product.id}>{product.name} · {product.slug}</option>)}</select></label>
        <label><span>Image role</span><select name="mediaType" defaultValue="product"><option value="product">Primary product</option><option value="detail">Detail / material</option><option value="lifestyle">Lifestyle</option><option value="demonstration">Demonstration / use</option></select></label>
        <label><span>Alternative text describing the selected images</span><input name="alt" maxLength={250} required/></label><label className="commerce-media-upload__files"><span>Finished product images</span><input name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" required /><small>Use the final product images, not supplier originals. Uploading marks them pending review; it does not publish them automatically.</small></label>
        <button className="button" type="submit">Upload private images</button>
      </form>
    </section>

    <section className="section commerce-table"><div className="section-heading"><div><div className="eyebrow">REVIEW QUEUE</div><h2>Every asset has an explicit state.</h2></div></div>{!media?.length ? <p>No media records exist.</p> : <div className="commerce-product-list">{media.map((asset) => { const product = Array.isArray(asset.products) ? asset.products[0] : asset.products; return <article className="commerce-product-row" key={asset.id}><div className="commerce-media-row"><div className="commerce-media-preview">{asset.asset_url ? <img src={asset.storage_path?.startsWith("private/")?`/api/media-preview/${asset.id}`:asset.asset_url} alt="" loading="lazy" /> : null}</div><div><strong>{product?.name || "Unknown product"}</strong><p>{asset.asset_url}</p><small>{status(asset.media_type)} · {status(asset.source)} · rights {status(asset.rights_status)} · verification {status(asset.verification_status)} · publication {status(asset.publication_status)}</small></div></div><div className="media-actions">{admin&&products?.find(p => p.id === asset.product_id && (
      (p.publication_state === "private" && ["draft", "ready"].includes(p.merchandising_status)
        && !["active", "paused", "archived", "rejected"].includes(p.lifecycle_status))
      || (p.publication_state === "published" && p.lifecycle_status === "active" && p.merchandising_status === "published")
    ))?<form className="catalog-command" action={reviewProductMedia.bind(null,asset.product_id,asset.id)}>
      <input type="hidden" name="version" value={products.find(p=>p.id===asset.product_id)?.updated_at}/>
      <label>Decision<select name="decision"><option value="restrict">Restrict</option><option value="reject">Reject</option><option value="unpublish">Unpublish</option>{products.find(p => p.id === asset.product_id)?.publication_state === "private" && <option value="approve">Approve rights and fidelity</option>}</select></label>
      <label>Evidence reference and review reason<textarea name="evidence" minLength={10} maxLength={2000} required/></label><button type="submit">Record decision</button></form>:<p>Administrator review or separately governed published revision required.</p>}</div></article>; })}</div>}</section>
  </div></main>;
}
