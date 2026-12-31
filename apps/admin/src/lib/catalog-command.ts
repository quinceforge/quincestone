export const reviewGates = [
  ["sourcing_status","Supplier sourcing"],["exact_sku_verified","Exact SKU"],
  ["sample_status","Sample"],["quality_result","Quality"],["functional_result","Functionality"],
  ["packaging_result","Packaging"],["media_verification","Media fidelity and rights"],
  ["economics_approval","Economics"],["shipping_terms_approval","Shipping terms"],
  ["returns_warranty_approval","Returns and warranty"],["price_approval","Price"],
  ["content_approval","Content"],["final_decision","Final readiness"],
] as const;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseCatalogCommand(form: FormData) {
  const get = (key: string) => {
    const value = form.get(key);
    if (typeof value !== "string") throw new Error("Invalid form field.");
    return value.trim();
  };
  const required = (key: string, max: number, min = 1) => {
    const value = get(key);
    if (value.length < min || value.length > max) throw new Error("Check required field lengths.");
    return value;
  };
  const id = get("id"), version = get("version"), action = get("action");
  if (!uuid.test(id) || !version || !Number.isFinite(Date.parse(version))) throw new Error("Reload the product before making changes.");
  const base = { target_product: id, expected_version: version };
  if (action === "content") return { name: "commerce_edit_product_draft", args: {
    ...base,target_name:required("name",160),target_headline:required("headline",160),target_description:required("description",2000)
  }, admin: false };
  if (action === "variant") {
    const variant = get("variant"), sku = get("sku"), currency = get("currency"), price = get("price"), active = get("active");
    if ((variant && !uuid.test(variant)) || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(sku) || !["NGN","USD","GBP","AED"].includes(currency)) throw new Error("Check the SKU and currency.");
    if (!["yes","no"].includes(active) || (active === "yes" && !price) || (price && (!/^\d+$/.test(price) || Number(price)<1 || Number(price)>2147483647))) throw new Error("Use a positive integer minor-unit price for an active variant.");
    return { name:"commerce_save_private_variant",args:{...base,target_variant:variant||null,target_sku:sku,target_currency:currency,target_price:price?Number(price):null,target_active:active==="yes"},admin:false };
  }
  if (action === "supplier-record") return {name:"commerce_record_supplier",args:{...base,target_name:required("supplierName",160),target_platform:required("source",160),evidence_note:required("evidence",2000,10)},admin:false};
  if (action === "supplier-approve") {
    const supplier=get("supplier");
    if(!uuid.test(supplier)) throw new Error("Select a recorded supplier.");
    return {name:"commerce_approve_supplier",args:{...base,target_supplier:supplier,evidence_note:required("evidence",2000,10)},admin:true};
  }
  if (action === "supplier-select") {
    const supplier=get("supplier"),variant=get("variant"),cost=get("cost"),currency=get("currency");
    if(!uuid.test(supplier)||!uuid.test(variant)||!["NGN","USD","GBP","AED"].includes(currency)||!/^\d+$/.test(cost)||Number(cost)<1||Number(cost)>2147483647) throw new Error("Select a supplier and SKU, and enter a positive quoted minor-unit cost.");
    return {name:"commerce_select_supplier",args:{...base,target_variant:variant,target_supplier:supplier,target_supplier_sku:required("supplierSku",160),target_currency:currency,target_cost:Number(cost),evidence_note:required("evidence",2000,10)},admin:false};
  }
  if (action === "review") {
    const gate = get("gate"), pass = get("pass");
    if (!reviewGates.some(([key])=>key===gate) || !["yes","no"].includes(pass)) throw new Error("Select a review gate and decision.");
    return {name:"commerce_review_private_product",args:{...base,target_gate:gate,target_pass:pass==="yes",evidence_note:required("evidence",2000,10)},admin:true};
  }
  if (action === "publish") {
    if (get("confirm")!=="yes") throw new Error("Confirm the publication decision.");
    return {name:"commerce_publish_reviewed_product",args:base,admin:true};
  }
  throw new Error("Unknown action.");
}
