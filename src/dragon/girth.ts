/** Length of the body from neck to tail, scene units. */
export const BODY = 28;

/** Radius of the body at arc length s. The same profile as girth() in glsl.ts. */
export function girthAt(s: number) {
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let r = 0.47 + (0.43 - 0.47) * ss(0, 1.6, s);
  r += (0.68 - r) * ss(1.4, 7.5, s);
  r += (0.6 - r) * ss(9, 15, s);
  return r * Math.pow(Math.max(1 - ss(12, 30, s), 0), 0.85) + 0.02;
}
