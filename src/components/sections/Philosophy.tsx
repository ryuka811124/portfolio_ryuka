import { Heading, Lede, Scrim } from "@/components/ui/Text";
import { philosophy, principles } from "@/content/site";

const DELAY = ["", "[--rise-delay:.12s]", "[--rise-delay:.24s]"];

export function Philosophy() {
  return (
    <section id="philosophy" data-shot="flank" aria-labelledby="philosophy-title" className="relative px-gutter pt-[calc(var(--spacing-chapter)*1.6)] pb-chapter">
      <Scrim shade="scrim-statement" />
      <Scrim shade="scrim-principles" />
      <Heading id="philosophy-title" size="statement" data-rise className="max-w-[11.5em] [text-shadow:0_0_3rem_rgb(5_7_10/.9)]">{philosophy.title}</Heading>
      <Lede data-rise className="mt-gap text-white [text-shadow:0_0_1.5rem_rgb(5_7_10/.95),0_0_.4rem_rgb(5_7_10/.8)]">{philosophy.text}</Lede>
      <dl className="mt-[clamp(16rem,62vh,38rem)] grid gap-x-gap lg:grid-cols-3">
        {principles.map((p, i) => (
          <div key={p.element} data-rise className={`border-t border-line pt-7 pb-9 ${DELAY[i]}`}>
            <dt className="font-display text-[1.75rem]/[1.2] text-white"><span className="mb-[2.2rem] block font-sans text-[.9375rem]/[1.4] text-ice">{p.element}</span>{p.title}</dt>
            <dd className="mt-[.8rem] max-w-[26em]">{p.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
