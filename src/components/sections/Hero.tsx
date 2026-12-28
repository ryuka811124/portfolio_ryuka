import { WakeButton } from "@/components/Controls";
import { Action, ActionRow } from "@/components/ui/Action";
import { Scrim } from "@/components/ui/Text";
import { hero, site } from "@/content/site";

export function Hero() {
  return (
    <section data-shot="hero" aria-labelledby="title" className="relative flex min-h-svh flex-col justify-end px-gutter pt-24 pb-[clamp(1.5rem,4.5vh,3rem)]">
      <Scrim shade="scrim-hero" />
      <h1 id="title" className="hero-title font-display text-[21vw]/none tracking-[.02em] text-white">{site.name}</h1>
      <div className="grid gap-x-gap gap-y-6 lg:grid-cols-[1fr_auto] lg:items-end">
        <p data-rise className="font-display text-[clamp(1.9rem,1.1rem+2.6vw,3.5rem)]/[1.06] text-white">{hero.lines[0]}<br />{hero.lines[1]}</p>
        <div data-rise className="grid max-w-[27rem] gap-4 [--rise-delay:.12s]">
          <p>{hero.text}</p>
          <ActionRow><Action href="#work">{hero.action}</Action><WakeButton /></ActionRow>
        </div>
      </div>
    </section>
  );
}
