import type { IUniform, Object3D } from "three";
import type { Life } from "./life";
import type { Spine } from "./spine";

/** The four parts of the dragon that answer to the four disciplines. */
export const TOPICS = ["systems", "applications", "ai", "bots"] as const;
export type Topic = (typeof TOPICS)[number];

/** Uniforms every dragon material shares with the scene around it. */
export type Shared = Record<
  "uTime" | "uKey" | "uPulse" | "uFog" | "uForm" | "uSpine" | "uBreath" | "uFocus" | "uBehind" | "uPx",
  IUniform
>;

/**
 * What the scene needs from a dragon, and all it knows about one. The procedural dragon and a rigged GLB
 * both implement it, so either can be swapped in without touching the page, the camera or the shots.
 */
export interface DragonActor {
  readonly root: Object3D;
  /** Brightness of the iris. */
  readonly eye: { value: number };
  /** Signals running along the whiskers, 0..1. */
  readonly signal: { value: number };
  update(dt: number, life: Life): void;
  dispose(): void;
}

export interface DragonOptions {
  shared: Shared;
  spine: Spine;
  /** Lighter geometry and shaders for phones and small machines. */
  light: boolean;
  onProgress?: (fraction: number) => void;
}
