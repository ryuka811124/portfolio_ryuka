"use client";

import { useEffect, useRef } from "react";
import { nav, site } from "@/content/site";
import { bus } from "@/lib/bus";
import { Mark } from "./Mark";
import { FlowLink } from "./Transition";

export function Header() {
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  useEffect(() => {
    const wide = matchMedia("(min-width: 48rem)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <header className="header">
      <FlowLink href="/" className="brand" aria-label="RYUKA, home"><Mark /><span>RYUKA</span></FlowLink>
      <nav className="header-nav" aria-label="Main">
        {nav.map((n) => <FlowLink key={n.href} href={n.href}>{n.label}</FlowLink>)}
      </nav>
      <button type="button" className="menu-button" aria-haspopup="dialog" onClick={() => { menu.current?.showModal(); bus.stage?.hold(true); }}>Menu</button>
      <dialog ref={menu} className="menu" aria-label="Menu" onClose={() => bus.stage?.hold(false)} data-lenis-prevent>
        <button type="button" className="menu-button" onClick={close}>Close</button>
        <nav aria-label="Menu">
          {nav.map((n) => <FlowLink key={n.href} href={n.href} onClick={close}>{n.label}</FlowLink>)}
        </nav>
        <a className="menu-mail" href={`mailto:${site.email}`}>{site.email}</a>
      </dialog>
    </header>
  );
}
