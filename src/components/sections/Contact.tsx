import { CopyEmail } from "@/components/Controls";
import { Action, ActionRow } from "@/components/ui/Action";
import { Heading, Lede, Scrim } from "@/components/ui/Text";
import { contact, site } from "@/content/site";

export function Contact() {
  return (
    <section id="contact" data-shot="ring" aria-labelledby="contact-title" className="relative flex min-h-[112svh] items-center px-gutter py-chapter max-md:items-end max-md:pt-[62svh]">
      <Scrim shade="scrim-contact" />
      <div className="max-w-[46rem] md:max-w-[min(46rem,52vw)]">
        <Heading id="contact-title" size="statement" data-rise>{contact.title}</Heading>
        <Lede data-rise measure="max-w-[27em]" className="mt-7">{contact.text}</Lede>
        <p data-rise className="mt-10 mb-8">
          <a href={`mailto:${site.email}`} className="font-display text-[clamp(1.35rem,.8rem+2.2vw,2.5rem)]/[1.2] wrap-anywhere text-ice underline decoration-ice-deep decoration-1 underline-offset-[.3em]">{site.email}</a>
        </p>
        <ActionRow data-rise><Action href={`mailto:${site.email}?subject=${encodeURIComponent(contact.subject)}`}>{contact.action}</Action><CopyEmail email={site.email} /></ActionRow>
      </div>
    </section>
  );
}
