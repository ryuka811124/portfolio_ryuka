import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/Controls";
import { Figure } from "@/components/Figure";
import { FlowLink } from "@/components/Transition";
import { findWork, work } from "@/content/work";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => work.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = findWork((await params).slug);
  return w ? { title: w.title, description: w.summary, alternates: { canonical: `/work/${w.slug}` } } : {};
}

export default async function Case({ params }: Props) {
  const { slug } = await params;
  const w = findWork(slug);
  if (!w) notFound();
  const next = work[(work.indexOf(w) + 1) % work.length];
  return (
    <article className="case">
      <Reveal />
      <header className="case-head" data-shot="case">
        <FlowLink className="link link-back" href="/#work">All work</FlowLink>
        <h1 className="statement" data-rise>{w.title}</h1>
        <p className="case-kind" data-rise>{w.kind}</p>
        <p className="lede" data-rise>{w.summary}</p>
        {w.links.length > 0 && <p className="row" data-rise>{w.links.map((l, i) => <a key={l.href} className={i ? "link" : "button"} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}<span className="sr"> (opens in a new tab)</span></a>)}</p>}
      </header>

      <div className="case-sheet" data-shot="work" data-solid>
        <dl className="facts">
          <div><dt>Discipline</dt><dd>{w.discipline}</dd></div>
          <div><dt>Year</dt><dd>{w.year}</dd></div>
          <div><dt>Status</dt><dd>{w.status}</dd></div>
          <div><dt>Built with</dt><dd>{w.stack.join(", ")}</dd></div>
        </dl>
        <figure className="case-figure">
          <Figure name={w.figure} caption={w.figureCaption} />
          <figcaption>{w.figureCaption}</figcaption>
        </figure>
        <section className="case-part"><h2>The problem</h2><div>{w.problem.map((p) => <p key={p}>{p}</p>)}</div></section>
        <section className="case-part"><h2>The form it took</h2><div>{w.approach.map((p) => <p key={p}>{p}</p>)}</div></section>
        {w.image && (
          <figure className="case-image">
            <Image src={w.image.src} width={w.image.width} height={w.image.height} alt={w.image.alt} sizes="(min-width: 80rem) 76rem, 94vw" />
            <figcaption>{w.image.caption}</figcaption>
          </figure>
        )}
        <section className="case-decisions">
          <h2>Decisions that shaped it</h2>
          <ul>{w.decisions.map((d) => <li key={d.title}><h3>{d.title}</h3><p>{d.text}</p></li>)}</ul>
        </section>
        <section className="case-part"><h2>Where it stands</h2><ul>{w.proof.map((p) => <li key={p}>{p}</li>)}</ul></section>
      </div>

      <nav className="case-next" data-shot="case" aria-label="Next project">
        <FlowLink href={`/work/${next.slug}`}><span>Next project</span><strong>{next.title}</strong></FlowLink>
      </nav>
    </article>
  );
}
