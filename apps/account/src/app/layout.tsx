import type { Metadata } from "next";
import "@quincestone/config/theme.css";
import "@quincestone/ui/styles.css";
import "./globals.css";
import "./account-forms.css";
import { brandEdition, brandHtmlAttributes, qvs4Icons } from "@quincestone/config/edition";
import { BrandHead } from "@quincestone/ui/brand-head";

export const metadata: Metadata = {
  title: { default: "Quincestone Account", template: "%s — Quincestone Account" },
  description: "Your Quincestone identity, purchases, saved products, settings, security, and support.",
};

if (brandEdition === "qvs4") metadata.icons = qvs4Icons;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" {...brandHtmlAttributes("account")}><BrandHead /><body>{children}</body></html>;
}
