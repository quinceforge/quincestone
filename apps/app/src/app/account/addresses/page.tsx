import Link from "next/link";
import { EmptyState } from "@/components/account/empty-state";
import { SectionPage } from "@/components/account/section-page";
import { listAddresses } from "@/lib/account/addresses";
import type { AccountAddress } from "@/lib/account/types";
import { removeAddressAction, saveAddressAction } from "../actions";

function AddressForm({ address }: { address?: AccountAddress }) {
  return (
    <form action={saveAddressAction} className="panel account-form" id="address-form">
      <h2>{address ? "Edit address" : "Add an address"}</h2>
      {address && <input type="hidden" name="id" value={address.id} />}
      <label>Label<input name="label" maxLength={100} defaultValue={address?.label ?? ""} placeholder="Home" /></label>
      <label>Recipient name<input name="recipient_name" required maxLength={200} defaultValue={address?.recipient_name} autoComplete="name" /></label>
      <label>Address line 1<input name="line1" required maxLength={300} defaultValue={address?.line1} autoComplete="address-line1" /></label>
      <label>Address line 2<input name="line2" maxLength={300} defaultValue={address?.line2 ?? ""} autoComplete="address-line2" /></label>
      <div className="field-row">
        <label>City<input name="city" required maxLength={150} defaultValue={address?.city} autoComplete="address-level2" /></label>
        <label>Province / state<input name="state_region" maxLength={150} defaultValue={address?.state_region ?? ""} autoComplete="address-level1" /></label>
      </div>
      <div className="field-row">
        <label>Postal code<input name="postal_code" maxLength={30} defaultValue={address?.postal_code ?? ""} autoComplete="postal-code" /></label>
        <label>Country code<input name="country_code" required minLength={2} maxLength={2} defaultValue={address?.country_code} autoComplete="country" placeholder="CA" /></label>
      </div>
      <label>Phone<input name="phone" maxLength={50} defaultValue={address?.phone ?? ""} autoComplete="tel" /></label>
      {!address && <label className="check-row"><input type="checkbox" name="is_default" /> Default shipping address</label>}
      <button type="submit" className="primary-button">{address ? "Save changes" : "Save address"}</button>
      {address && <Link className="text-link" href="/account/addresses">Cancel edit</Link>}
    </form>
  );
}

export default async function AddressesPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; removed?: string; error?: string }> }) {
  const [result, query] = await Promise.all([listAddresses(), searchParams]);
  const address = result.data?.find((item) => item.id === query.edit);

  return (
    <SectionPage eyebrow="Account" title="Addresses" intro="Manage your saved delivery addresses.">
      {query.saved && <p className="form-message" role="status">Address saved.</p>}
      {query.removed && <p className="form-message" role="status">Address removed.</p>}
      {query.error && <p className="form-error" role="alert">{query.error}</p>}
      {result.error ? <p className="form-error" role="alert">{result.error}</p> : <>
        {query.edit && !address && <p role="alert">This address is unavailable.</p>}
        {result.data?.length ? <div className="card-list">
          {result.data.map((item) => (
            <article className="panel" key={item.id}>
              <strong>{item.label || item.recipient_name}{item.is_default ? " · Default" : ""}</strong>
              <p>{item.recipient_name}<br />{item.line1}{item.line2 && <><br />{item.line2}</>}<br />
                {item.city}{item.state_region ? `, ${item.state_region}` : ""} {item.postal_code}<br />{item.country_code}
              </p>
              <div className="personal-address-actions">
                <Link className="text-link" href={`/account/addresses?edit=${encodeURIComponent(item.id)}#address-form`}>Edit address</Link>
                <form action={removeAddressAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button type="submit" className="text-button">Remove</button>
                </form>
              </div>
            </article>
          ))}
        </div> : <EmptyState title="No addresses yet." body="Add a delivery address when you are ready." />}
        {(!query.edit || address) && <AddressForm key={address?.id} address={address} />}
      </>}
    </SectionPage>
  );
}
