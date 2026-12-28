import type { Metadata } from "next";
import { disciplines, site } from "@/content/site";
import type { CaseStudy } from "@/content/work";

const at = (path: string) => new URL(path, site.url).href;
const IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: "The RYUKA dragon coiled through the letters RYUKA" };

/** Title, description, canonical address and share card for one page. Next.js does not merge these by itself. */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title, description, alternates: { canonical: path },
    openGraph: { type: "article", siteName: site.name, locale: "en", url: path, title: `${title} | ${site.name}`, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title: `${title} | ${site.name}`, description, images: [IMAGE] },
  };
}

export const siteMetadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}. ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { type: "website", siteName: site.name, locale: "en", url: "/", title: `${site.name}. ${site.tagline}`, description: site.description, images: [IMAGE] },
  twitter: { card: "summary_large_image", title: `${site.name}. ${site.tagline}`, description: site.description, images: [IMAGE] },
};

const brand = { "@id": at("/#ryuka") };

export const siteGraph = () => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": at("/#website"), url: at("/"), name: site.name, description: site.description, inLanguage: "en", publisher: brand },
    { "@type": "Organization", ...brand, name: site.name, slogan: site.tagline, url: at("/"), logo: at("/icon.svg"), email: site.email, sameAs: [site.github], knowsAbout: disciplines.map((d) => d.title) },
  ],
});

export const workGraph = (w: CaseStudy) => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CreativeWork", name: w.title, headline: `${w.title}: ${w.kind}`, description: w.summary, url: at(`/work/${w.slug}`), dateCreated: w.year, inLanguage: "en", keywords: w.stack.join(", "), creator: { "@type": "Organization", ...brand, name: site.name, url: at("/") }, ...(w.links.length ? { sameAs: w.links.map((l) => l.href) } : {}) },
    { "@type": "BreadcrumbList", itemListElement: [["RYUKA", "/"], ["Selected work", "/#work"], [w.title, `/work/${w.slug}`]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: at(path) })) },
  ],
});
