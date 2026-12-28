import { Action } from "@/components/ui/Action";
import { Heading, Lede, Scrim } from "@/components/ui/Text";
import { disciplines, expertise, type Discipline } from "@/content/site";
import { findWork } from "@/content/work";

const CHAPTER = "relative flex min-h-[118svh] flex-col justify-center px-gutter py-28 max-md:min-h-[128svh] max-md:justify-end max-md:pt-[58svh] max-md:pb-12";
const RULED = "border-t border-line last:border-b";

export function Expertise() {
  return (
    <section id="expertise" aria-labelledby="expertise-title">
      <div data-shot="study" className={CHAPTER}>
        <Scrim shade="scrim-side" />
        <Heading id="expertise-title" data-rise className="max-w-[8em]">{expertise.title}</Heading>
        <ul data-rise className="mt-gap w-[min(100%,27rem)]">
          {disciplines.map((d) => (
            <li key={d.id} className={RULED}>
              <a href={`#${d.id}`} data-focus={d.id} className="flex items-baseline justify-between gap-4 py-[.95rem] text-white transition-[padding,color] duration-500 ease-flow hover:pl-3 hover:text-ice">
                <span>{d.title}</span><small className="text-small text-steel">{d.anatomy}</small>
              </a>
            </li>
          ))}
        </ul>
      </div>
      {disciplines.map((d) => <DisciplineChapter key={d.id} {...d} />)}
    </section>
  );
}

/** One capability, told beside the part of the dragon that stands for it. */
function DisciplineChapter({ id, shot, anatomy, title, text, builds, project }: Discipline) {
  const example = findWork(project)!;
  return (
    <article id={id} data-shot={shot} data-topic={id} aria-labelledby={`${id}-title`} className={CHAPTER}>
      <Scrim shade="scrim-side" />
      <div className="max-w-[min(34rem,100%)] md:max-w-[min(34rem,42vw)]">
        <p data-rise className="mb-4 text-ice">{anatomy}</p>
        <Heading as="h3" id={`${id}-title`} data-rise>{title}</Heading>
        <Lede data-rise className="mt-6">{text}</Lede>
        <ul data-rise className="mt-8 mb-6">{builds.map((b) => <li key={b} className={`${RULED} py-[.7rem] text-white`}>{b}</li>)}</ul>
        <Action variant="link" data-rise data-focus={id} href={`/work/${example.slug}`}>See it in {example.title}</Action>
      </div>
    </article>
  );
}
