import type { Metadata } from "next";
import "@quincestone/config/theme.css";
import "@quincestone/ui/styles.css";
import "./globals.css";
import "./quincestone-system.css";
import { brandEdition, brandHtmlAttributes, qvs4Icons } from "@quincestone/config/edition";
import { BrandHead } from "@quincestone/ui/brand-head";

export const metadata: Metadata = {
  title: "Quincestone — Business Platform",
  description: "The authenticated Quincestone business platform for turning customer demand into structured operations and outcomes.",
  robots: { index: false, follow: false },
};

if (brandEdition === "qvs4") metadata.icons = qvs4Icons;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" {...brandHtmlAttributes("business-os")}><BrandHead /><body>{children}</body></html>;
}
