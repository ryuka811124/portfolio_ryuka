"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import type { Stage } from "@/gl/stage";
import { preloadModels } from "@/dragon/source";
import { bus, wantsStill } from "@/lib/bus";
import { deviceTier, mayGiveUp, rememberTooSlow } from "@/lib/device";
import { CEILING, END_AFTER, FONT_PATIENCE, HURRY_AFTER, STALL } from "@/opening/config";
import { sampleInk } from "@/opening/ink";
import { LoadProgress } from "@/opening/progress";
import { calmTimeline, createCounter, openingTimeline } from "@/opening/timelines";
import { LoadingScreen } from "./LoadingScreen";

const SEEN = "ryuka-opened";
const HURRY = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/** Loads the stage, then plays loading → water → hero. Removes itself and everything it made when done. */
export function Opening({ canvas, stage, displayFont }: {
  canvas: RefObject<HTMLCanvasElement | null>;
  stage: RefObject<Stage | null>;
  displayFont: string;
}) {
  const screen = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const root = document.documentElement, el = screen.current, view = canvas.current;
    if (!el || !view) return;
    root.dataset.live = "";
    const still = wantsStill();
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN) === "1"; } catch { /* storage blocked */ }
    // The full opening belongs to a first arrival at the top of the home page.
    const droplets = !still && !seen && location.pathname === "/" && !location.hash && scrollY < innerHeight / 2;

    const tier = deviceTier(), light = tier !== "full";

    let cancelled = false, settled = false, playing = false;
    let timeline: gsap.core.Timeline | null = null;
    let limits: ReturnType<typeof setTimeout>[] = [];

    const opened = () => {
      if ("opened" in root.dataset) return;
      root.dataset.opened = "";
      dispatchEvent(new CustomEvent("ryuka:opened"));
    };
    const hurry = () => { if (timeline) gsap.to(timeline, { timeScale: 4, duration: 0.25, overwrite: true }); };
    const calmNow = () => { if (wantsStill()) timeline?.progress(1); };
    const unlisten = () => {
      limits.forEach(clearTimeout);
      HURRY.forEach((n) => removeEventListener(n, hurry));
      removeEventListener("ryuka:motion", calmNow);
    };
    const finished = () => { unlisten(); stage.current?.finishOpening(); opened(); setDone(true); };

    const play = () => {
      if (cancelled) return;
      playing = true;
      try { sessionStorage.setItem(SEEN, "1"); } catch { /* storage blocked */ }
      const s = stage.current;
      if (!s || still) {
        s?.finishOpening();
        s?.start();
        timeline = calmTimeline(el, opened, finished);
        return;
      }
      s.setInk((count) => sampleInk(el.querySelectorAll<HTMLElement>("[data-digit], [data-percent]"), count, view.clientHeight));
      s.start();
      timeline = openingTimeline({ screen: el, cues: s.cues, water: s, droplets, onReveal: opened, onAwake: () => s.wake(), onDone: finished });
      HURRY.forEach((n) => addEventListener(n, hurry, { passive: true }));
      addEventListener("ryuka:motion", calmNow);
      limits = [setTimeout(hurry, HURRY_AFTER * 1000), setTimeout(() => timeline?.progress(1), END_AFTER * 1000)];
    };

    const counter = createCounter(el, play);
    let quiet = 0, total = 0;
    const progress = new LoadProgress((v) => { quiet = 0; counter.to(v); });

    /** No 3D: the still image takes over and the page opens as usual. */
    const withoutStage = () => {
      root.dataset.gl = "off";
      bus.stage = null;
      if (settled) return;
      settled = true;
      progress.finish();
    };
    // GSAP's clock ignores long freezes, so a slow shader compile is not mistaken for a dead connection.
    const watch = (_t: number, ms: number) => {
      quiet += ms / 1000; total += ms / 1000;
      if (settled) gsap.ticker.remove(watch);
      else if (quiet > STALL || total > CEILING) { console.warn("3D scene took too long; showing the still image."); withoutStage(); }
    };
    gsap.ticker.add(watch);

    /** The scene has to go although the page is already open, or opening. */
    const dropStage = () => {
      const s = stage.current;
      stage.current = null;
      withoutStage();
      if (playing) timeline?.progress(1);
      s?.dispose();
    };
    const lost = (e: Event) => { e.preventDefault(); dropStage(); };
    const tooSlow = () => {
      if (!mayGiveUp()) return;
      rememberTooSlow();
      dropStage();
    };
    view.addEventListener("webglcontextlost", lost);

    if (tier === "image") withoutStage(); // nothing of the 3D scene is downloaded
    else (async () => {
      preloadModels(light);
      const fonts = Promise.race([
        document.fonts.load(`400 80px ${displayFont}`, "RYUKA0123456789%").catch(() => undefined),
        new Promise((r) => setTimeout(r, FONT_PATIENCE * 1000)),
      ]).then(() => progress.set("fonts", 1));
      const { Stage } = await import("@/gl/stage");
      progress.set("engine", 1);
      await fonts;
      if (cancelled || settled) return;
      const s = new Stage({ canvas: view, fontFamily: displayFont, still, droplets, light, onProgress: (part, f) => progress.set(part, f), onTooSlow: tooSlow });
      try {
        await s.load();
      } catch (e) { s.dispose(); throw e; }
      if (cancelled || settled) { s.dispose(); return; }
      settled = true;
      stage.current = s;
      bus.stage = s;
      root.dataset.gl = "on";
      dispatchEvent(new CustomEvent("ryuka:stage"));
      progress.finish();
    })().catch((e) => { console.warn("3D scene unavailable:", e); if (!cancelled) withoutStage(); });

    return () => {
      cancelled = true;
      gsap.ticker.remove(watch);
      counter.kill();
      if (timeline) { gsap.killTweensOf(timeline); timeline.kill(); }
      unlisten();
      view.removeEventListener("webglcontextlost", lost);
      stage.current?.dispose();
      stage.current = null;
      bus.stage = null;
    };
  }, [canvas, stage, displayFont]);

  return done ? null : <LoadingScreen ref={screen} />;
}
