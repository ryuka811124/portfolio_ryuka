"use client";

import { useEffect, useState } from "react";
import { bus, followSystemMotion, saveStill, wantsStill } from "@/lib/bus";
import { styles } from "./ui/Action";

/** Stops or restarts all ambient motion. The choice is remembered. */
export function MotionToggle() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    const sync = () => setStill(wantsStill());
    sync();
    addEventListener("ryuka:motion", sync);
    const unfollow = followSystemMotion();
    return () => { unfollow(); removeEventListener("ryuka:motion", sync); };
  }, []);
  return (
    <button type="button" className={styles.text} aria-pressed={still} onClick={() => { saveStill(!still); }}>
      Pause motion<span className="switch" aria-hidden="true" />
    </button>
  );
}

export function WakeButton() {
  return (
    <button type="button" className={`${styles.text} needs-gl`} onClick={() => bus.stage?.wake(innerWidth / 2, innerHeight / 2)}>
      Wake the dragon
    </button>
  );
}

export function CopyEmail({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try { await navigator.clipboard.writeText(email); setState("copied"); } catch { setState("failed"); }
    setTimeout(() => setState("idle"), 2600);
  };
  return (
    <button type="button" className={styles.text} onClick={copy}>
      <span aria-live="polite">{state === "copied" ? "Address copied" : state === "failed" ? "Couldn’t copy. Select the address instead." : "Copy address"}</span>
    </button>
  );
}

/** Marks [data-rise] elements as they enter the view. Without JavaScript they are simply visible. */
export function Reveal() {
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); seen.unobserve(e.target); }
    }), { rootMargin: "0px 0px -12% 0px" });
    const start = () => document.querySelectorAll("[data-rise]").forEach((el) => seen.observe(el));
    const opened = "opened" in document.documentElement.dataset;
    if (opened) start(); else addEventListener("ryuka:opened", start, { once: true });
    return () => { seen.disconnect(); removeEventListener("ryuka:opened", start); };
  }, []);
  return null;
}
