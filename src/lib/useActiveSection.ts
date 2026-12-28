"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { nav } from "@/content/site";

/** The href of the menu entry for the section in the middle of the screen, or null. */
export function useActiveSection() {
  const pathname = usePathname();
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    setActive(pathname.startsWith("/work/") ? "/#work" : null);
    if (pathname !== "/") return;
    const middle = new Set<string>();
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) middle.add(e.target.id); else middle.delete(e.target.id);
      setActive(nav.find((n) => middle.has(n.href.slice(2)))?.href ?? null);
    }, { rootMargin: "-50% 0px -49% 0px" });
    for (const n of nav) { const el = document.getElementById(n.href.slice(2)); if (el) watch.observe(el); }
    return () => watch.disconnect();
  }, [pathname]);
  return active;
}
