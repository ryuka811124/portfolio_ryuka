import { ProjectCard } from "@/components/ui/ProjectCard";
import { Heading } from "@/components/ui/Text";
import { work } from "@/content/work";

export function Work() {
  return (
    <section id="work" data-shot="work" aria-labelledby="work-title" className="px-gutter py-chapter">
      <Heading id="work-title" size="statement" data-rise>Selected work</Heading>
      <ol className="mt-[clamp(2.5rem,7vw,6rem)] grid gap-[clamp(1rem,2vw,1.75rem)]">
        {work.map((w) => <li key={w.slug} data-rise className="group"><ProjectCard project={w} /></li>)}
      </ol>
    </section>
  );
}
