import type { Metadata } from "next";
import { Reveal } from "@/components/Controls";
import { JsonLd } from "@/components/JsonLd";
import { Contact } from "@/components/sections/Contact";
import { Expertise } from "@/components/sections/Expertise";
import { Hero } from "@/components/sections/Hero";
import { Philosophy } from "@/components/sections/Philosophy";
import { Work } from "@/components/sections/Work";
import { siteGraph } from "@/lib/seo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <JsonLd data={siteGraph()} />
      <Reveal />
      <Hero />
      <Philosophy />
      <Expertise />
      <Work />
      <Contact />
    </>
  );
}
