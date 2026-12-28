"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { wantsStill } from "@/lib/bus";

const DEGREES = 2.4;

/**
 * Leans its child towards the pointer and hands it the pointer's place as --lamp-x and --lamp-y.
 * Mouse and pen only. In calm mode the lamp still follows, but nothing leans.
 */
export function Tilt({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !matchMedia("(hover: hover)").matches) return;
    gsap.set(el, { transformPerspective: 1400 });
    const turn = { duration: 0.7, ease: "power3.out" };
    const rx = gsap.quickTo(el, "rotationX", turn), ry = gsap.quickTo(el, "rotationY", turn);
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--lamp-x", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--lamp-y", `${(y * 100).toFixed(1)}%`);
      const still = wantsStill();
      rx(still ? 0 : (0.5 - y) * DEGREES); ry(still ? 0 : (x - 0.5) * DEGREES);
    };
    const leave = () => { rx(0); ry(0); };
    const clear = () => { el.style.removeProperty("--lamp-x"); el.style.removeProperty("--lamp-y"); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", clear);
    return () => {
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); el.removeEventListener("focusin", clear);
      gsap.killTweensOf(el); gsap.set(el, { clearProps: "transform" });
    };
  }, []);
  return <div ref={box}>{children}</div>;
}
