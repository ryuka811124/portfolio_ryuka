"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { Stage } from "@/gl/stage";
import type { ShotName } from "@/gl/poses";
import { bus } from "@/lib/bus";
import { Opening } from "./opening/Opening";

/** The canvas behind the page, the opening in front of it, and the link between pointer, scroll and camera. */
export function Experience({ displayFont }: { displayFont: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    let size = 0;
    const onResize = () => { cancelAnimationFrame(size); size = requestAnimationFrame(() => stage.current?.resize()); };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== "touch") stage.current?.move(e.clientX, e.clientY); };
    const onDown = (e: PointerEvent) => {
      if (!("opened" in document.documentElement.dataset)) return;
      if ((e.target as Element | null)?.closest("a,button,input,dialog,[data-solid]")) return;
      stage.current?.wake(e.clientX, e.clientY);
    };
    addEventListener("resize", onResize);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      cancelAnimationFrame(size);
      removeEventListener("resize", onResize); removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onDown);
    };
  }, []);

  // Sections name their shot with data-shot; the camera moves between neighbours as one passes the other.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const s = bus.stage;
      if (!s) return;
      const marks = [...document.querySelectorAll<HTMLElement>("main [data-shot]")];
      if (!marks.length) return;
      const vh = innerHeight, start = vh * 0.92, end = vh * 0.3;
      let i = 0;
      while (i < marks.length - 1 && marks[i + 1].getBoundingClientRect().top < start) i++;
      const shot = (n: number) => marks[n].dataset.shot as ShotName;
      if (i === 0) return s.setShot(shot(0));
      const t = Math.min(1, (start - marks[i].getBoundingClientRect().top) / (start - end));
      s.setShot(shot(i - 1), shot(i), t);
    };
    const request = () => { raf ||= requestAnimationFrame(update); };
    request();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    addEventListener("ryuka:stage", request);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", request); removeEventListener("resize", request); removeEventListener("ryuka:stage", request);
    };
  }, [pathname]);

  return (
    <>
      <div className="stage" aria-hidden="true"><canvas ref={canvas} /></div>
      <Opening canvas={canvas} stage={stage} displayFont={displayFont} />
    </>
  );
}
