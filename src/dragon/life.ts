import { MathUtils, Vector4 } from "three";
import { TOPICS, type Topic } from "./types";

const damp = (a: number, b: number, k: number, dt: number) => MathUtils.lerp(b, a, Math.exp(-k * dt));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** One breath: in for two fifths of it, a short hold, then a longer way out. Returns 0..1. */
export function breathAt(time: number, period = 5.6) {
  const x = (time / period) % 1;
  if (x < 0.38) return smooth(x / 0.38);
  if (x < 0.46) return 1;
  return 1 - smooth((x - 0.46) / 0.54);
}

export interface Input {
  /** Pointer or finger, -1..1 from the centre of the screen. */
  x: number;
  y: number;
  /** Seconds since it last moved; Infinity if it never has. */
  idle: number;
  /** Scroll speed in screens per second. */
  scroll: number;
}

/**
 * Everything that makes the dragon seem alive, as a handful of numbers: breath, blink, where it looks, how
 * scrolling pushes it, and which part answers the visitor. It knows nothing of meshes, so both dragons use it.
 */
export class Life {
  breath = 0;
  /** 0 = open, 1 = shut. */
  blink = 0;
  /** Where the attention is, -1..1. The eye gets there first, then the head, then the body. */
  readonly gaze = { x: 0, y: 0 };
  readonly look = { x: 0, y: 0 };
  readonly lean = { x: 0, y: 0 };
  /** Smoothed scroll push, about -1..1. */
  surge = 0;
  /** Strength of each topic, in the order of TOPICS. */
  readonly focus = new Vector4();

  private time = 0;
  private nextBlink = 2.4;
  private topic: Topic | null = null;
  private level = 0;

  setFocus(topic: Topic | null, level = 1) {
    this.topic = topic;
    this.level = level;
  }

  /** `still` is calm mode: no movement of its own, but focus still answers, at once. */
  update(dt: number, input: Input, still = false) {
    const k = still ? 1e3 : 1;
    TOPICS.forEach((t, i) => {
      const goal = t === this.topic ? this.level : 0, now = this.focus.getComponent(i);
      this.focus.setComponent(i, damp(now, goal, (goal > now ? 5 : 2.2) * k, dt));
    });
    if (still) {
      this.breath = 0.4; this.blink = 0; this.surge = 0;
      for (const v of [this.gaze, this.look, this.lean]) v.x = v.y = 0;
      return;
    }
    const t = (this.time += dt);
    this.breath = breathAt(t);

    // a pointer at rest loses its hold, and the dragon looks around on its own
    const held = Number.isFinite(input.idle) ? 1 - MathUtils.smoothstep(input.idle, 3.5, 7) : 0;
    const wx = Math.sin(t * 0.31) * 0.5 + Math.sin(t * 0.13 + 2) * 0.3, wy = Math.sin(t * 0.23 + 1) * 0.35;
    const x = MathUtils.lerp(wx, input.x, held), y = MathUtils.lerp(wy, input.y, held);
    const chase = (v: { x: number; y: number }, rate: number) => { v.x = damp(v.x, x, rate, dt); v.y = damp(v.y, y, rate, dt); };
    chase(this.gaze, 7); chase(this.look, 2.6); chase(this.lean, 1.3);

    const push = MathUtils.clamp(input.scroll * 0.45, -1, 1);
    this.surge = damp(this.surge, push, Math.abs(push) > Math.abs(this.surge) ? 6 : 1.6, dt);

    if (t > this.nextBlink + 0.34) this.nextBlink = t + 3 + Math.random() * 5;
    const b = MathUtils.clamp((t - this.nextBlink) / 0.34, 0, 1);
    this.blink = Math.sin(b * Math.PI) ** 0.7;
  }
}
