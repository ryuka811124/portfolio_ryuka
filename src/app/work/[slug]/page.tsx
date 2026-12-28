import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseHead } from "@/components/case/CaseHead";
import { CaseSheet } from "@/components/case/CaseSheet";
import { NextProject } from "@/components/case/NextProject";
import { Reveal } from "@/components/Controls";
import { JsonLd } from "@/components/JsonLd";
import { Action, ActionRow } from "@/components/ui/Action";
import { Heading, Lede } from "@/components/ui/Text";
import { findWork, work } from "@/content/work";
import { pageMetadata, workGraph } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => work.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = findWork((await params).slug);
  return w ? pageMetadata({ title: w.title, description: w.summary, path: `/work/${w.slug}` }) : {};
}

export default async function Case({ params }: Props) {
  const w = findWork((await params).slug);
  if (!w) notFound();
  const next = work[(work.indexOf(w) + 1) % work.length];
  return (
    <article>
      <JsonLd data={workGraph(w)} />
      <Reveal />
      <CaseHead>
        <Action variant="link" href="/#work" className="mb-auto">All work</Action>
        <Heading as="h1" size="statement" data-rise className="mt-12 max-w-[12em]">{w.title}</Heading>
        <p data-rise className="mt-4 mb-6 text-[length:var(--text-lede)] text-ice">{w.kind}</p>
        <Lede data-rise>{w.summary}</Lede>
        {w.links.length > 0 && (
          <ActionRow as="p" data-rise className="mt-8">{w.links.map((l, i) => <Action key={l.href} variant={i ? "link" : "button"} href={l.href}>{l.label}</Action>)}</ActionRow>
        )}
      </CaseHead>
      <CaseSheet study={w} />
      <NextProject slug={next.slug} title={next.title} />
    </article>
  );
}
