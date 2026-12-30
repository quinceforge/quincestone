import { QuincestoneQMark } from "@quincestone/ui/brand-signature";

export function AccountAuthBrand() {
  return (
    <p className="eyebrow" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
      <QuincestoneQMark micro aria-hidden="true" width={16} height={16} />
      Quincestone Account
    </p>
  );
}
