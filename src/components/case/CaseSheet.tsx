import Image from "next/image";
import type { ReactNode } from "react";
import { Figure } from "@/components/Figure";
import { Heading } from "@/components/ui/Text";
import type { CaseStudy } from "@/content/work";

const CAPTION = "mt-4 text-small text-steel";
const RULE = "border-t border-line";

/** The written part of a case study. data-covers lets the 3D scene rest while this hides it. */
export function CaseSheet({ study: w }: { study: CaseStudy }) {
  const facts = [["Discipline", w.discipline], ["Year", w.year], ["Status", w.status], ["Built with", w.stack.join(", ")]];
  return (
    <div data-shot="work" data-solid data-covers className="border-y border-line bg-[rgb(7_10_13/.9)] px-gutter py-[clamp(2.5rem,6vw,6rem)] *:mx-auto *:max-w-[76rem] [&>*+*]:mt-[clamp(4rem,9vw,8rem)]">
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-x-gap gap-y-6">
        {facts.map(([k, v]) => <div key={k}><dt className="text-small text-steel">{k}</dt><dd className="text-white">{v}</dd></div>)}
      </dl>
      <figure className="border border-line bg-ink p-[clamp(1rem,4vw,4rem)]">
        <Figure name={w.figure} caption={w.figureCaption} />
        <figcaption className={CAPTION}>{w.figureCaption}</figcaption>
      </figure>
      <Part title="The problem"><Paragraphs text={w.problem} /></Part>
      <Part title="The form it took"><Paragraphs text={w.approach} /></Part>
      {w.image && (
        <figure>
          <Image src={w.image.src} width={w.image.width} height={w.image.height} alt={w.image.alt} sizes="(min-width: 80rem) 76rem, 94vw" className="h-auto w-full border border-line" />
          <figcaption className={CAPTION}>{w.image.caption}</figcaption>
        </figure>
      )}
      <section>
        <Heading size="heading">Decisions that shaped it</Heading>
        <ul className="mt-10 grid gap-x-gap lg:grid-cols-3">
          {w.decisions.map((d) => <li key={d.title} className={`${RULE} pt-6 pb-8`}><h3 className="mb-[.8rem] font-display text-[1.4rem]/[1.25] text-white">{d.title}</h3><p>{d.text}</p></li>)}
        </ul>
      </section>
      <Part title="Where it stands"><ul>{w.proof.map((p) => <li key={p} className={`${RULE} max-w-[40em] py-[.8rem] text-[1.125rem]`}>{p}</li>)}</ul></Part>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="grid gap-x-gap gap-y-6 lg:grid-cols-[5fr_7fr]"><Heading size="heading">{title}</Heading>{children}</section>;
}
function Paragraphs({ text }: { text: string[] }) {
  return <div className="grid content-start gap-5">{text.map((p) => <p key={p} className="max-w-[40em] text-[1.125rem]">{p}</p>)}</div>;
}
