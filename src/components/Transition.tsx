"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, type ComponentProps, type MouseEvent } from "react";
import Lenis from "lenis";
import { wantsStill } from "@/lib/bus";

const Go = createContext<(href: string) => void>(() => {});

/** A sheet of dark water that rises over the page, and drains once the next one is ready. t: 0 below, 1 covered, 2 gone above. */
function sheet(t: number, bow: number) {
  const top = 100 - Math.min(t, 1) * 100, bottom = 100 - Math.max(t - 1, 0) * 100;
  return `M0 ${top}C25 ${top - bow} 40 ${top + bow * 0.7} 60 ${top - bow * 0.4}S90 ${top + bow * 0.5} 100 ${top}V${bottom}C78 ${bottom - bow} 62 ${bottom + bow * 0.6} 42 ${bottom - bow * 0.5}S14 ${bottom + bow * 0.5} 0 ${bottom}Z`;
}

export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter(), pathname = usePathname();
  const svg = useRef<SVGSVGElement>(null), path = useRef<SVGPathElement>(null), edge = useRef<SVGPathElement>(null);
  const covered = useRef(false), busy = useRef(false), rescue = useRef<ReturnType<typeof setTimeout>>(undefined), lenis = useRef<Lenis | null>(null), first = useRef(true);

  const run = useCallback((from: number, to: number, ms: number) => new Promise<void>((done) => {
    const t0 = performance.now();
    svg.current?.classList.add("is-on");
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const d = sheet(from + (to - from) * e, Math.sin(k * Math.PI) * 16);
      path.current?.setAttribute("d", d); edge.current?.setAttribute("d", d);
      if (k < 1) requestAnimationFrame(step);
      else { if (to === 2) svg.current?.classList.remove("is-on"); done(); }
    };
    requestAnimationFrame(step);
  }), []);

  const go = useCallback(async (href: string) => {
    if (busy.current) return;
    if (wantsStill()) return router.push(href);
    busy.current = true;
    router.prefetch(href);
    await run(0, 1, 620);
    covered.current = true;
    router.push(href);
    // never leave the page covered if navigation fails
    clearTimeout(rescue.current); // the one from an earlier page must not open this one
    rescue.current = setTimeout(() => { if (covered.current) { covered.current = false; busy.current = false; void run(1, 2, 620); } }, 5000);
  }, [router, run]);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    lenis.current?.resize();
    if (!location.hash) { lenis.current?.scrollTo(0, { immediate: true, force: true }); }
    else document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    if (covered.current) {
      covered.current = false;
      const t = setTimeout(() => void run(1, 2, 760).then(() => { busy.current = false; }), 120);
      return () => { clearTimeout(t); busy.current = false; };
    }
  }, [pathname, run]);

  // Smooth wheel scrolling, only when motion is welcome. Touch keeps the browser's own feel.
  useEffect(() => {
    const sync = () => {
      lenis.current?.destroy(); lenis.current = null;
      if (wantsStill()) return;
      lenis.current = new Lenis({ lerp: 0.11, anchors: true, autoRaf: true }); // its loop sleeps while nothing scrolls
    };
    sync();
    addEventListener("ryuka:motion", sync);
    return () => { removeEventListener("ryuka:motion", sync); lenis.current?.destroy(); };
  }, []);

  return (
    <Go.Provider value={go}>
      {children}
      <svg ref={svg} className="sheet" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path ref={path} className="sheet-body" d="M0 0" />
        <path ref={edge} className="sheet-edge" d="M0 0" />
      </svg>
    </Go.Provider>
  );
}

/** A link between pages that travels under water. Same-page anchors and modified clicks behave as usual. */
export function FlowLink({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const go = useContext(Go), pathname = usePathname();
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (href.split("#")[0] === pathname) return;
    e.preventDefault();
    go(href);
  };
  return <Link href={href} onClick={click} {...rest} />;
}
