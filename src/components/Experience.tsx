"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { Topic } from "@/dragon/types";
import type { Stage } from "@/gl/stage";
import type { ShotName } from "@/gl/poses";
import { bus } from "@/lib/bus";
import { Opening } from "./opening/Opening";

/** Strength of the answer: a link the visitor points at, or simply the section they are reading. */
const POINTED = 1, READING = 0.45;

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
    // pointer events stop once a finger starts to scroll; touch events do not
    const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) stage.current?.move(t.clientX, t.clientY); };
    addEventListener("touchstart", onTouch, { passive: true });
    addEventListener("touchmove", onTouch, { passive: true });
    addEventListener("resize", onResize);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      cancelAnimationFrame(size);
      removeEventListener("touchstart", onTouch); removeEventListener("touchmove", onTouch);
      removeEventListener("resize", onResize); removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onDown);
    };
  }, []);

  // Sections name their shot with data-shot; the camera moves between neighbours as one passes the other.
  useEffect(() => {
    let raf = 0;
    let reading: Topic | null = null, pointed: Topic | null = null, sent: string | undefined;
    const answer = () => {
      const topic = pointed ?? reading, level = pointed ? POINTED : READING, key = `${topic}${level}`;
      if (key === sent || !bus.stage) return;
      sent = key;
      bus.stage.focus(topic, level);
    };
    // the page is static, so its sections are looked up once per page, not on every scroll frame
    const covering = [...document.querySelectorAll("main [data-covers]")], marks = [...document.querySelectorAll<HTMLElement>("main [data-shot]")];
    const update = () => {
      raf = 0;
      const s = bus.stage;
      if (!s) return;
      const covers = "opened" in document.documentElement.dataset && covering.some((el) => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });
      s.hold("covered", covers);
      if (!marks.length) return;
      const vh = innerHeight, start = vh * 0.92, end = vh * 0.3;
      let i = 0;
      while (i < marks.length - 1 && marks[i + 1].getBoundingClientRect().top < start) i++;
      const shot = (n: number) => marks[n].dataset.shot as ShotName;
      reading = (marks[i].dataset.topic as Topic | undefined) ?? null;
      answer();
      if (i === 0) return s.setShot(shot(0));
      const t = Math.min(1, (start - marks[i].getBoundingClientRect().top) / (start - end));
      s.setShot(shot(i - 1), shot(i), t);
    };
    const request = () => { raf ||= requestAnimationFrame(update); };
    // Anything with data-focus="topic" makes that part of the dragon answer: hover, keyboard focus or touch.
    const point = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-focus]");
      pointed = (el?.dataset.focus as Topic | undefined) ?? null;
      answer();
    };
    const release = () => { pointed = null; answer(); };
    const START = ["pointerover", "focusin", "touchstart"] as const, END = ["focusout", "pointercancel"] as const;
    START.forEach((n) => addEventListener(n, point, { passive: true }));
    END.forEach((n) => addEventListener(n, release));
    document.documentElement.addEventListener("pointerleave", release);
    request();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    addEventListener("ryuka:stage", request);
    return () => {
      cancelAnimationFrame(raf);
      START.forEach((n) => removeEventListener(n, point));
      END.forEach((n) => removeEventListener(n, release));
      document.documentElement.removeEventListener("pointerleave", release);
      bus.stage?.focus(null);
      bus.stage?.hold("covered", false);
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
