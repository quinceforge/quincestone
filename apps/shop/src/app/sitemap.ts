import type { MetadataRoute } from "next";
import { departments } from "@quincestone/types/catalogue-taxonomy";

const routes = ["", "/products", ...departments.map((department) => department.path), "/search", "/standard", "/shipping", "/returns", "/support"];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((path) => ({ url: `https://shop.quincestone.com${path}`, changeFrequency: path ? "weekly" : "daily", priority: path ? 0.7 : 1 }));
}
