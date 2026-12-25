"use client";
import { useActionState, useState } from "react";
import { draftCurrencies, draftDepartments } from "@/lib/product-draft";
import { createProductDraft } from "./actions";

export function DraftForm() {
  const [state, action, pending] = useActionState(createProductDraft, { error: "" });
  const [fields, setFields] = useState({ name: "", slug: "", collection: "", headline: "", description: "", sku: "", currency: "", price: "" });
  const change = (key: keyof typeof fields) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFields(old => ({ ...old, [key]: event.target.value }));
  };
  return <form action={action} className="section draft-form">
    <fieldset disabled={pending}>
      <legend>Product identity</legend>
      <label>Product name<input name="name" required maxLength={160} value={fields.name} onChange={change("name")} /></label>
      <label>Unique slug<input name="slug" required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={fields.slug} onChange={change("slug")} aria-describedby="slug-tip" /><small id="slug-tip">Lowercase letters, numbers and hyphens. This becomes the stable product identifier.</small></label>
      <label>Department<select name="collection" required value={fields.collection} onChange={change("collection")}><option value="">Select department</option>{draftDepartments.filter(d => d.value !== "work").map(d => <option key={d.value} value={d.value}>{d.label}</option>)}</select><small>Choose an available department. Work is temporarily unavailable until its canonical database migration is verified. Drafts remain private.</small></label>
      <label>Draft headline<input name="headline" required maxLength={160} value={fields.headline} onChange={change("headline")} /></label>
      <label>Draft description<textarea name="description" required maxLength={2000} rows={5} value={fields.description} onChange={change("description")} /><small>Do not enter unverified specifications, promises or supplier claims as facts.</small></label>
    </fieldset>
    <fieldset disabled={pending}>
      <legend>Optional initial variant</legend>
      <p>Leave all fields empty if SKU and price are not known. A variant remains inactive and cannot be purchased.</p>
      <label>SKU<input name="sku" maxLength={80} value={fields.sku} onChange={change("sku")} /></label>
      <label>Currency<select name="currency" value={fields.currency} onChange={change("currency")}><option value="">Select currency</option>{draftCurrencies.map(c => <option key={c} value={c}>{c}</option>)}</select><small>Currency selection is not a claim of live market support.</small></label>
      <label>Proposed price (minor units)<input name="price" inputMode="numeric" pattern="[0-9]+" maxLength={10} value={fields.price} onChange={change("price")} /><small>For example, 10000 means 100.00 in these currencies. Leave blank until known.</small></label>
    </fieldset>
    {state.error && <p role="alert" className="draft-error">{state.error}</p>}
    <button className="draft-submit" disabled={pending}>{pending ? "Creating private draft…" : "Create private draft"}</button>
    <p aria-live="polite">{pending ? "Saving product, evidence record and audit together." : "Nothing is published or approved by this action."}</p>
  </form>;
}
