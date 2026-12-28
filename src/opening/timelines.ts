import gsap from "gsap";
import { CLEARED, IMPACTS, TRAVEL } from "./config";

/** Uniforms the timelines drive. The stage owns them; GSAP only writes `value`. */
export interface Cues {
  emerge: { value: number };
  scatter: { value: number };
  fade: { value: number };
  /** Seconds since the first droplet hit the lens. */
  impact: { value: number };
  form: { value: number };
  rise: { value: number };
  ambient: { value: number };
}

export interface Ripples {
  ripple(x: number, y: number, strength: number, radius: number): void;
}

/** The counter. Each call retargets one tween, so the number glides however unevenly the assets arrive. */
export function createCounter(screen: HTMLElement, onFull: () => void) {
  const bar = screen.querySelector<HTMLElement>("[role=progressbar]")!;
  const [hundreds, tens, ones] = screen.querySelectorAll<HTMLElement>("[data-digit]");
  const state = { value: 0 };
  let drawn = -1, full = false;
  const draw = () => {
    screen.style.setProperty("--level", state.value.toFixed(4));
    const n = Math.floor(state.value * 100 + 1e-6);
    if (n === drawn) return;
    drawn = n;
    hundreds.hidden = n < 100;
    tens.textContent = String(Math.floor(n / 10) % 10);
    ones.textContent = String(n % 10);
    bar.setAttribute("aria-valuenow", String(n));
  };
  return {
    to(goal: number) {
      if (full) return;
      gsap.to(state, {
        value: goal, duration: 0.3 + 0.6 * (goal - state.value), ease: "power2.out", overwrite: true, onUpdate: draw,
        onComplete: () => { if (goal >= 1 && !full) { full = true; onFull(); } },
      });
    },
    kill: () => gsap.killTweensOf(state),
  };
}

/** Scene 1, exit: the digits turn liquid and the light behind them goes out. */
export function loadingOutro(screen: HTMLElement) {
  const q = gsap.utils.selector(screen);
  return gsap.timeline()
    .set(q(".loader-count"), { filter: "url(#loader-melt)" }, 0)
    .to(q("#loader-melt feDisplacementMap"), { attr: { scale: 46 }, duration: 0.75, ease: "power2.in" }, 0)
    .to(q(".loader-count"), { opacity: 0, duration: 0.5, ease: "power1.in" }, 0.22)
    .to(q(".loader-dust"), { scale: 0.55, opacity: 0, duration: 0.7, ease: "power2.in" }, 0)
    .to(q(".loader-light"), { opacity: 0, scale: 1.25, duration: 0.8, ease: "power1.inOut" }, 0.1)
    .to(q(".loader-veil"), { opacity: 0, duration: 0.35, ease: "none" }, 0);
}

/** Scene 2: droplets emerge from the digits, float apart and thin out. */
export function dropletScene(cues: Cues, water: Ripples) {
  return gsap.timeline()
    .call(() => water.ripple(0.5, 0.5, 0.07, 0.07), undefined, 0.02)
    .to(cues.emerge, { value: 1, duration: 1.1, ease: "none" }, 0)
    .to(cues.scatter, { value: 1, duration: 2.7, ease: "sine.inOut" }, 0.65)
    .to(cues.fade, { value: 1, duration: 1.7, ease: "none" }, 2.45);
}

/** Scene 3: the last droplets hit the lens and their rings uncover the hero. Time 0 is the first impact. */
export function revealScene(cues: Cues, water: Ripples, lead: number) {
  const tl = gsap.timeline();
  tl.fromTo(cues.impact, { value: -lead }, { value: CLEARED, duration: lead + CLEARED, ease: "none", immediateRender: false }, 0);
  for (const [x, y, at] of IMPACTS) tl.call(() => water.ripple(x, y, 0.3, 0.03), undefined, lead + at);
  return tl.to(cues.ambient, { value: 1, duration: 2, ease: "sine.out" }, lead + 0.7);
}

export interface OpeningParts {
  screen: HTMLElement;
  cues: Cues;
  water: Ripples;
  /** False on a repeat visit or a deep link: straight from the number to the rings. */
  droplets: boolean;
  onReveal: () => void;
  onAwake: () => void;
  onDone: () => void;
}

/** The whole opening as one timeline, so it can be sped up, finished or killed in a single call. */
export function openingTimeline({ screen, cues, water, droplets, onReveal, onAwake, onDone }: OpeningParts) {
  const lead = droplets ? TRAVEL : 0.05;
  const hit = droplets ? 2.95 : 0.4;
  const tl = gsap.timeline({ onComplete: onDone });
  tl.add(loadingOutro(screen), 0);
  if (droplets) tl.add(dropletScene(cues, water), 0.12);
  // The dragon and the letters gather while they can only be seen inside the droplets.
  tl.to(cues.form, { value: 1, duration: droplets ? 3.3 : 2.4, ease: "sine.out" }, droplets ? 0.7 : 0);
  tl.to(cues.rise, { value: 1, duration: droplets ? 2.4 : 1.8, ease: "sine.inOut" }, droplets ? 1.1 : 0);
  tl.add(revealScene(cues, water, lead), hit - lead);
  tl.call(onReveal, undefined, hit + 0.75);
  tl.call(onAwake, undefined, hit + 2);
  return tl;
}

/** Reduced motion, or no 3D: a plain cross-fade. */
export function calmTimeline(screen: HTMLElement, onReveal: () => void, onDone: () => void) {
  return gsap.timeline({ onComplete: onDone }).call(onReveal, undefined, 0).to(screen, { opacity: 0, duration: 0.6, ease: "none" }, 0.02);
}
