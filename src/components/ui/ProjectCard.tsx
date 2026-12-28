import { Figure } from "@/components/Figure";
import { FlowLink } from "@/components/Transition";
import { disciplines } from "@/content/site";
import type { CaseStudy } from "@/content/work";
import { Tilt } from "./Tilt";

/** A project as one large link. Pointer and keyboard focus light it, start its drawing and wake its part of the dragon. */
export function ProjectCard({ project: w }: { project: Pick<CaseStudy, "slug" | "title" | "kind" | "summary" | "discipline" | "status" | "figure" | "figureCaption"> }) {
  return (
    <Tilt>
      <FlowLink
        href={`/work/${w.slug}`} data-card data-solid data-focus={disciplines.find((d) => d.project === w.slug)?.id}
        className={
          "relative isolate grid gap-x-gap gap-y-6 overflow-hidden rounded-plate border border-line surface-plate p-[clamp(1.4rem,3.4vw,3.25rem)] transition-colors duration-500 " +
          "hover:border-ice/55 focus-visible:rounded-plate focus-visible:border-ice/55 xl:grid-cols-[5fr_7fr] xl:group-even:grid-cols-[7fr_5fr] " +
          // the lamp: follows the pointer, rests over the title for keyboard users
          "before:absolute before:inset-0 before:-z-1 before:bg-[radial-gradient(32rem_circle_at_var(--lamp-x,18%)_var(--lamp-y,20%),rgb(165_219_245/.13),transparent_70%)] before:opacity-0 before:transition-opacity before:duration-500 hover:before:opacity-100 focus-visible:before:opacity-100"
        }
      >
        <div className="flex flex-col xl:group-even:order-2">
          <h3 className="font-display text-[clamp(1.9rem,1.2rem+2.4vw,3.4rem)]/[1.05] text-white">{w.title}</h3>
          <p className="mt-2 mb-[1.4rem] text-ice">{w.kind}</p>
          <p>{w.summary}</p>
          <p className="mt-auto flex flex-wrap gap-x-7 gap-y-1 pt-7 text-small text-steel"><span>{w.discipline}</span><span>{w.status}</span></p>
        </div>
        <Figure name={w.figure} caption={w.figureCaption} />
      </FlowLink>
    </Tilt>
  );
}
