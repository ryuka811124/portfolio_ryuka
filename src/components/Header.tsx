"use client";

import { useEffect, useRef } from "react";
import { nav, site } from "@/content/site";
import { bus } from "@/lib/bus";
import { useActiveSection } from "@/lib/useActiveSection";
import { Mark } from "./Mark";
import { FlowLink } from "./Transition";
import { Scrim } from "./ui/Text";

const MENU_BUTTON = "min-h-11 px-1 text-white";

export function Header() {
  const menu = useRef<HTMLDialogElement>(null);
  const active = useActiveSection();
  const close = () => menu.current?.close();
  const current = (href: string) => (href === active ? ("true" as const) : undefined);

  useEffect(() => {
    const wide = matchMedia("(min-width: 48rem)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <header data-page className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-gutter py-[1.1rem]">
      <Scrim shade="scrim-header" />
      <FlowLink href="/" aria-label="RYUKA, home" className="inline-flex min-h-11 items-center gap-3 font-display text-[1.25rem]/none tracking-[.14em] text-white"><Mark className="w-[1.45rem]" /><span>{site.name}</span></FlowLink>
      <nav aria-label="Main" className="hidden gap-9 md:flex">
        {nav.map((n) => (
          <FlowLink key={n.href} href={n.href} aria-current={current(n.href)} className="relative inline-flex min-h-11 items-center text-[.9375rem] transition-colors duration-300 hover:text-ice aria-[current]:text-white after:absolute after:inset-x-0 after:bottom-1.5 after:h-px after:origin-left after:scale-x-0 after:bg-ice after:transition-transform after:duration-500 after:ease-flow aria-[current]:after:scale-x-100">{n.label}</FlowLink>
        ))}
      </nav>
      <button type="button" className={`${MENU_BUTTON} md:hidden`} aria-haspopup="dialog" onClick={() => { menu.current?.showModal(); bus.stage?.hold("menu", true); }}>Menu</button>
      <dialog ref={menu} aria-label="Menu" onClose={() => bus.stage?.hold("menu", false)} data-lenis-prevent className="h-dvh max-h-none w-full max-w-none flex-col bg-void/97 px-gutter pt-[1.1rem] pb-8 text-white open:flex">
        <button type="button" className={`${MENU_BUTTON} self-end`} onClick={close}>Close</button>
        <nav aria-label="Menu" className="my-auto grid">
          {nav.map((n) => <FlowLink key={n.href} href={n.href} onClick={close} aria-current={current(n.href)} className="py-[.55rem] font-display text-[clamp(2.4rem,12vw,3.5rem)]/[1.1] aria-[current]:text-ice">{n.label}</FlowLink>)}
        </nav>
        <a href={`mailto:${site.email}`} className="py-[.6rem] wrap-anywhere text-silver underline">{site.email}</a>
      </dialog>
    </header>
  );
}
