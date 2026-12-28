"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Stage as StageClass } from "@/gl/stage";
import type { ShotName } from "@/gl/poses";
import { bus, wantsStill } from "@/lib/bus";
import { DROP, SLIT } from "./Mark";

const MIN_MS = 2600;
const GIVE_UP_MS = 25000;
const SEEN = "ryuka-opened";

/** The canvas behind the page, the loading sequence in front of it, and the link between scroll and camera. */
export function Experience({ displayFont }: { displayFont: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<StageClass | null>(null);
  const loader = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(0);
  const [phase, setPhase] = useState<"loading" | "breaking" | "done">("loading");
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    let cancelled = false, raf = 0, real = 0, shown = 0, ended = false;
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN) === "1"; } catch { /* storage blocked */ }
    const still = wantsStill();
    const min = still ? 500 : seen ? 900 : MIN_MS;
    const t0 = performance.now();
    let ready = false;

    const finish = () => {
      if (ended || cancelled) return;
      ended = true;
      try { sessionStorage.setItem(SEEN, "1"); } catch { /* storage blocked */ }
      setPhase("breaking");
      setTimeout(() => {
        if (cancelled) return;
        stage.current?.open(still);
        root.dataset.opened = "";
        dispatchEvent(new CustomEvent("ryuka:opened"));
      }, still ? 0 : 560);
      setTimeout(() => !cancelled && setPhase("done"), still ? 300 : 1500);
    };

    // The number follows real progress, but never faster than the sequence can be read.
    let last = t0;
    const count = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.1); last = t;
      const cap = Math.min(1, (t - t0) / min);
      const goal = Math.min(real, cap);
      shown = Math.min(goal, shown + Math.max((goal - shown) * 5 * dt, 0.12 * dt));
      if (goal >= 1 && shown > 0.992) shown = 1;
      setValue(Math.floor(shown * 100));
      loader.current?.style.setProperty("--level", String(shown));
      if (shown >= 1 && ready) finish(); else raf = requestAnimationFrame(count);
    };
    raf = requestAnimationFrame(count);

    const withoutStage = () => { root.dataset.gl = "off"; stage.current = null; bus.stage = null; real = 1; ready = true; };

    (async () => {
      real = 0.04;
      const fonts = document.fonts.load(`400 80px ${displayFont}`, "RYUKA").catch(() => undefined);
      const { Stage } = await import("@/gl/stage");
      real = 0.14;
      await fonts;
      real = 0.18;
      if (cancelled || !canvas.current) return;
      const s = new Stage({ canvas: canvas.current, fontFamily: displayFont, still, onProgress: (f) => { real = 0.18 + f * 0.82; } });
      stage.current = s;
      const lost = (e: Event) => { e.preventDefault(); s.stop(); root.dataset.gl = "off"; };
      canvas.current.addEventListener("webglcontextlost", lost);
      await s.load();
      if (cancelled) { s.dispose(); return; }
      if (ended) { s.dispose(); withoutStage(); return; }
      bus.stage = s;
      root.dataset.gl = "on";
      dispatchEvent(new CustomEvent("ryuka:stage"));
      s.start();
      ready = true;
    })().catch((e) => { console.warn("3D scene unavailable:", e); if (!cancelled) withoutStage(); });

    const timer = setTimeout(() => { if (!ready) { withoutStage(); } }, GIVE_UP_MS);

    let size = 0;
    const onResize = () => { cancelAnimationFrame(size); size = requestAnimationFrame(() => stage.current?.resize()); };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== "touch") stage.current?.move(e.clientX, e.clientY); };
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest("a,button,input,dialog,[data-solid]")) return;
      stage.current?.wake(e.clientX, e.clientY);
    };
    addEventListener("resize", onResize);
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf); clearTimeout(timer);
      removeEventListener("resize", onResize); removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onDown);
      stage.current?.dispose(); stage.current = null; bus.stage = null;
    };
  }, [displayFont]);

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
      {phase !== "done" && (
        <div ref={loader} className="loader" data-phase={phase}>
          <div className="loader-drop" aria-hidden="true">
            <svg viewBox="0 0 64 66">
              <defs>
                <clipPath id="ld-drop"><path d={DROP} /></clipPath>
                <linearGradient id="ld-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9f0fb" /><stop offset=".5" stopColor="#6fa9c4" /><stop offset="1" stopColor="#17303e" /></linearGradient>
              </defs>
              <g clipPath="url(#ld-drop)">
                <g className="loader-level">
                  <path className="loader-wave loader-wave-back" d="M-64 4Q-56 0-48 4T-32 4T-16 4T0 4T16 4T32 4T48 4T64 4T80 4T96 4T112 4T128 4V80H-64Z" />
                  <path className="loader-wave" fill="url(#ld-water)" d="M-64 4Q-56 1-48 4T-32 4T-16 4T0 4T16 4T32 4T48 4T64 4T80 4T96 4T112 4T128 4V80H-64Z" />
                </g>
              </g>
              <path className="loader-line" d={DROP} />
              <path className="loader-slit" d={SLIT} />
            </svg>
          </div>
          <div className="loader-count" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
            <span aria-hidden="true">{value}</span>
          </div>
        </div>
      )}
    </>
  );
}
