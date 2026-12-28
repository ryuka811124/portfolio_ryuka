import type { Topic } from "@/dragon/types";
import type { ShotName } from "@/gl/poses";

/** The page and the WebGL stage share this small contract, so either works without the other. */
export interface StageApi {
  setShot(from: ShotName, to?: ShotName, t?: number): void;
  /** Lets the part of the dragon that stands for a discipline answer. */
  focus(topic: Topic | null, level?: number): void;
  wake(x?: number, y?: number): void;
  /** Stops drawing while something covers the scene. It resumes when every reason is gone. */
  hold(reason: "menu" | "covered", on: boolean): void;
  setStill(still: boolean): void;
}

export const bus: { stage: StageApi | null } = { stage: null };

const KEY = "ryuka-motion";

/** Calm mode: the visitor's saved choice first, then the system setting. */
export function wantsStill() {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return saved ? saved === "still" : matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function saveStill(still: boolean) {
  try { localStorage.setItem(KEY, still ? "still" : "moving"); } catch { /* storage blocked */ }
  document.documentElement.dataset.motion = still ? "still" : "moving";
  bus.stage?.setStill(still);
  dispatchEvent(new CustomEvent("ryuka:motion"));
}
