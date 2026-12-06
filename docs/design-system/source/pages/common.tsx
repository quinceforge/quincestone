import type { ReactNode } from "react";
import { Icon, type EcosystemDestination } from "../../engineering/packages/ui/src";

/** Strip shown on every composition: the content is placeholder, never Quincestone data. */
export function Illustrative({ children }: { children?: ReactNode }) {
  return (
    <div className="annot" role="note">
      <Icon name="info" size={16} decorative />
      <span><strong>Illustrative content.</strong> {children ?? "Names, figures and records are placeholders, not Quincestone data."}</span>
    </div>
  );
}

export const corporateFooter = {
  groups: [
    { title: "Platform", links: [{ label: "Understand demand", href: "/discover" }, { label: "Build the experience", href: "/build" }, { label: "Operate the work", href: "/operate" }, { label: "Learn from outcomes", href: "/scale" }] },
    { title: "Products", links: [{ label: "Shop", href: "https://shop.quincestone.com" }, { label: "Business OS", href: "/business" }, { label: "Deals", href: "/deal" }, { label: "Edge", href: "/edge" }] },
    { title: "Account", links: [{ label: "Sign in", href: "/account" }, { label: "Create account", href: "/account/create" }] },
    { title: "Company", links: [{ label: "About", href: "/company" }, { label: "Contact", href: "/contact" }] },
  ],
  legal: [{ label: "Privacy", href: "/privacy" }, { label: "Terms", href: "/terms" }, { label: "Cookies", href: "/cookies" }, { label: "Security", href: "/security" }],
};

/**
 * Mirrors packages/config/src/brand.ts. Deals is withheld: docs/09_DEPLOYMENT_AND_ENVIRONMENTS.md
 * keeps external Deal navigation off until the canonical hostname is confirmed.
 */
export const destinations: EcosystemDestination[] = [
  { app: "shop", label: "Shop", href: "https://shop.quincestone.com" },
  { app: "account", label: "Account", href: "https://app.quincestone.com/account" },
  { app: "business-os", label: "Business OS", href: "https://app.quincestone.com" },
];
