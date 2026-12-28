import { MotionToggle } from "@/components/Controls";
import { site } from "@/content/site";

export function Footer() {
  return (
    <footer data-page data-solid className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line bg-void/70 px-gutter py-5 text-[.9375rem]">
      <p>© {new Date().getFullYear()} {site.name}</p>
      <MotionToggle />
      <a href={site.github} rel="me noopener" className="inline-flex min-h-11 items-center underline underline-offset-[.35em]">GitHub</a>
    </footer>
  );
}
