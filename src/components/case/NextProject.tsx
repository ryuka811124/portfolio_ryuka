import { FlowLink } from "@/components/Transition";

export function NextProject({ slug, title }: { slug: string; title: string }) {
  return (
    <nav data-shot="case" aria-label="Next project" className="flex min-h-[70svh] items-end px-gutter py-chapter">
      <FlowLink href={`/work/${slug}`} className="group">
        <span className="text-ice">Next project</span>
        <strong className="mt-3 block bg-linear-to-r from-ice to-ice bg-[length:0_1px] bg-[position:0_100%] bg-no-repeat font-display text-statement font-normal tracking-normal text-white transition-[background-size] duration-800 ease-flow group-hover:bg-[length:100%_1px] group-focus-visible:bg-[length:100%_1px]">{title}</strong>
      </FlowLink>
    </nav>
  );
}
