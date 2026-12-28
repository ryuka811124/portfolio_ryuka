import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { work } from "@/content/work";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", ...work.map((w) => `/work/${w.slug}`)].map((p) => ({ url: new URL(p, site.url).href }));
}
