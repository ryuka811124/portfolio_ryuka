/** Signed-distance primitives. Points and results are plain numbers to keep the inner loop allocation-free. */
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;

/** Polynomial smooth minimum / maximum. */
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a, b, k) => -smin(-a, -b, k);

export const sphere = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;

export const ellipsoid = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const dx = x - cx, dy = y - cy, dz = z - cz;
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Capsule whose radius runs from ra to rb. */
export const cone = (x, y, z, a, b, ra, rb) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
};

const catmull = (p0, p1, p2, p3, t) =>
  0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);

/**
 * A tapered tube through control points [x, y, z, radius].
 * `flat` squeezes the section along the given axis, `rings` adds growth rings (for horns).
 */
export function tube(points, { steps = 8, rings = 0, ringDepth = 0, flat = null } = {}) {
  const P = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) P.push([0, 1, 2, 3].map((k) => catmull(a[k], b[k], c[k], d[k], s / steps)));
  }
  P.push(points.at(-1).slice());
  const n = P.length - 1;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k], p[k] - p[3]);
    hi[k] = Math.max(hi[k], p[k] + p[3]);
  }
  const [fx, fy, fz] = flat ?? [1, 1, 1];
  return (x, y, z) => {
    // cheap bound first: far away, the box distance is enough
    const bd = Math.hypot(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - y, 0, y - hi[1]), Math.max(lo[2] - z, 0, z - hi[2]));
    if (bd > 0.35) return bd;
    let best = 1e9;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[i + 1];
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9), 0, 1);
      let r = mix(a[3], b[3], t);
      if (rings) r *= 1 + ringDepth * Math.sin(((i + t) / n) * rings * Math.PI * 2);
      const d = Math.hypot((px - bx * t) * fx, (py - by * t) * fy, (pz - bz * t) * fz) - r;
      if (d < best) best = d;
    }
    return best;
  };
}
