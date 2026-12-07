import type { Metadata } from "next";
import "@quincestone/config/theme.css";
import "@quincestone/ui/styles.css";
import "./globals.css";
import "./qvs.css";
import { brandEdition, brandHtmlAttributes, qvs4Icons } from "@quincestone/config/edition";
import { BrandHead } from "@quincestone/ui/brand-head";

export const metadata: Metadata = {
  title: "Quincestone Control Plane",
  description: "Internal platform administration for Quincestone.",
};

if (brandEdition === "qvs4") metadata.icons = qvs4Icons;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" {...brandHtmlAttributes("admin")}>
      <BrandHead />
      <body>{children}</body>
    </html>
  );
}
