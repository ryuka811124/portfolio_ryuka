export type P3 = [number, number, number];
/** Ten control points, head first. */
export interface Pose { points: P3[] }

export interface Shot {
  pose: Pose;
  camera: P3;
  target: P3;
  /** Where the target lands on screen, in half-screens from the centre. */
  shift: [number, number];
  fov: number;
  /** Key light level: lower it where text sits over the dragon. */
  key: number;
  haze: number;
  /** How far the head follows the pointer. */
  look: number;
  eye: number;
  signal: number;
  wordmark: number;
  droplets: number;
}

const ring = (radius: number, turns: number, start: number, depth: number): Pose => ({
  points: Array.from({ length: 10 }, (_, i) => {
    const a = start + (i / 9) * turns * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius, -i * depth] as P3;
  }),
});

/** Rises out of the lower left, threads the wordmark and faces the visitor. */
const HERO: Pose = { points: [
  [2.35, -1.25, 3.3], [3.75, -1.2, 2.55], [5.75, -0.35, 1.0], [5.5, 2.3, -1.4], [2.3, 2.75, -2.3],
  [-0.4, 0.2, -2.0], [-2.7, -2.0, -0.2], [-5.4, -1.7, 1.2], [-7.3, 1.4, -0.6], [-5.2, 4.4, -3.4],
] };
const HERO_TALL: Pose = { points: [
  [0.35, -1.75, 3.0], [1.45, -1.5, 2.0], [2.35, 0.2, 0.2], [1.3, 2.5, -1.5], [-1.3, 2.3, -1.9],
  [-1.9, 0.0, -1.4], [-0.6, -2.3, -1.0], [1.6, -3.9, -0.6], [0.6, -6.3, 0.2], [-2.4, -7.2, -1.0],
] };
/** One long diagonal, close to the lens. */
const FLANK: Pose = { points: [
  [8.6, 4.2, -2.4], [7.2, 3.5, -1.9], [5.0, 2.5, -1.0], [2.6, 1.1, -0.2], [0.4, -0.5, 0.1],
  [-2.0, -1.7, -0.3], [-4.6, -2.3, -1.3], [-7.4, -2.0, -2.6], [-10.0, -0.8, -4.0], [-13.0, 0.6, -5.4],
] };
/** Presented for study: head at the origin, body arching away. */
const STUDY: Pose = { points: [
  [0, 0, 0], [1.4, 0.0, -0.75], [3.9, 0.1, -1.9], [5.9, 1.9, -3.6], [3.6, 3.9, -5.4],
  [-0.4, 3.1, -6.0], [-3.6, 0.6, -5.6], [-6.4, -1.4, -6.4], [-9.6, -0.4, -8.0], [-12.6, 1.4, -9.0],
] };
/** Far off, swimming level across the dark. */
const DISTANT: Pose = { points: [
  [7.4, 1.7, -7.0], [6.0, 1.4, -7.2], [3.6, 0.2, -7.4], [0.9, -1.1, -7.4], [-2.0, -0.9, -7.4],
  [-4.8, 0.6, -7.4], [-7.6, 1.2, -7.6], [-10.6, 0.2, -8.0], [-13.6, -1.0, -8.4], [-16.6, -0.6, -9.0],
] };
const CASE: Pose = { points: [
  [4.9, 2.2, -1.2], [6.1, 2.6, -2.0], [8.4, 2.4, -3.4], [9.2, -0.2, -4.4], [7.0, -2.6, -4.6],
  [3.6, -3.6, -5.0], [0.0, -4.0, -6.0], [-3.8, -3.6, -7.4], [-7.6, -3.0, -8.8], [-11.0, -2.4, -10.0],
] };
const RING = ring(3.05, 1.42, -0.36 * Math.PI, 0.2);

const base = { shift: [0, 0] as [number, number], fov: 30, key: 1, haze: 1, look: 0, eye: 1.6, signal: 0, wordmark: 0, droplets: 1 };

export type ShotName = "hero" | "flank" | "study" | "spine" | "scale" | "eye" | "whisker" | "work" | "ring" | "case";

export const WIDE: Record<ShotName, Shot> = {
  hero: { ...base, pose: HERO, camera: [0, 0.15, 15.2], target: [0, 0.1, 0], shift: [0, 0.07], look: 1, wordmark: 1 },
  flank: { ...base, pose: FLANK, camera: [-1.6, 1.0, 8.4], target: [0.6, 0.0, 0], key: 0.8, haze: 0.5, droplets: 0.8 },
  study: { ...base, pose: STUDY, camera: [-4.6, 0.9, 10.5], target: [0.6, 0.7, -1.4], shift: [0.34, 0], look: 0.7 },
  spine: { ...base, pose: STUDY, camera: [1.2, 5.6, 2.6], target: [4.6, 1.2, -2.6], shift: [0.36, 0], key: 1.1, haze: 0.6, droplets: 0.6 },
  scale: { ...base, pose: STUDY, camera: [3.6, 1.5, 3.4], target: [5.5, 1.35, -3.0], shift: [0.38, 0], key: 1.15, haze: 0.5, droplets: 0.5 },
  eye: { ...base, pose: STUDY, camera: [-1.35, 0.75, 3.9], target: [-0.9, 0.32, 0.95], shift: [0.46, 0], key: 0.95, haze: 0.6, eye: 1.9, look: 0.22, droplets: 0.5 },
  whisker: { ...base, pose: STUDY, camera: [-6.4, 0.5, 5.4], target: [-0.7, -0.05, 0.3], shift: [0.36, 0], haze: 0.9, look: 0.6, signal: 1, droplets: 0.7 },
  work: { ...base, pose: DISTANT, camera: [0, 0, 15], target: [0, 0, 0], key: 0.34, haze: 0.35, eye: 0.8, droplets: 0.5 },
  ring: { ...base, pose: RING, camera: [-1.6, 0.5, 18.2], target: [0, 0, 0], shift: [0.42, 0.1], key: 1, haze: 0.9, look: 0.35 },
  case: { ...base, pose: CASE, camera: [0, 0, 15], target: [0, 0, 0], key: 0.6, haze: 0.45, look: 0.5, droplets: 0.6 },
};

/** Phones: the dragon takes the upper part of the screen and the text the lower. */
export const TALL: Record<ShotName, Shot> = {
  hero: { ...WIDE.hero, pose: HERO_TALL, camera: [0, 0, 17.5], target: [0, -0.4, 0], shift: [0, 0.24] },
  flank: { ...WIDE.flank, camera: [-1.0, 1.0, 9.5], key: 0.55 },
  study: { ...WIDE.study, camera: [-4.6, 0.9, 13], shift: [0.05, 0.42] },
  spine: { ...WIDE.spine, camera: [1.4, 5.4, 3.0], shift: [0, 0.46] },
  scale: { ...WIDE.scale, camera: [2.9, 1.6, 4.6], shift: [0, 0.46] },
  eye: { ...WIDE.eye, camera: [-1.7, 0.85, 5.6], shift: [0.12, 0.46] },
  whisker: { ...WIDE.whisker, camera: [-8.8, 0.8, 7.6], shift: [0.05, 0.46] },
  work: WIDE.work,
  ring: { ...WIDE.ring, camera: [-1.6, 0.5, 27], shift: [0, 0.42] },
  case: { ...WIDE.case, camera: [3.2, 0.4, 17], target: [3.2, 0.4, 0], key: 0.5, shift: [0, 0.35] },
};
