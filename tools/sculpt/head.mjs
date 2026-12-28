/** The dragon's head. Faces +z, up is +y, mirrored in x. The neck leaves at z = -1.25. */
import { smin, smax, sphere, ellipsoid, cone, tube } from "./sdf.mjs";

export const bounds = { lo: [-1.5, -1.25, -3.1], hi: [1.5, 2.15, 1.95], h: 0.0165 };

const brow = tube([[0.1, 0.4, 0.62, 0.05], [0.27, 0.475, 0.38, 0.1], [0.44, 0.525, 0.04, 0.125], [0.58, 0.64, -0.36, 0.08], [0.7, 0.83, -0.72, 0.012]]);
const lidLow = tube([[0.2, 0.17, 0.42, 0.03], [0.39, 0.12, 0.2, 0.048], [0.5, 0.2, -0.08, 0.04]]);
const lidUp = tube([[0.2, 0.36, 0.46, 0.03], [0.37, 0.435, 0.28, 0.055], [0.5, 0.4, 0.04, 0.05], [0.54, 0.28, -0.16, 0.03]]);
const cheek = tube([[0.24, 0.02, 0.62, 0.06], [0.44, 0.02, 0.18, 0.13], [0.58, 0.02, -0.28, 0.16], [0.56, 0.06, -0.7, 0.1]]);
const lipUp = tube([[0.0, -0.1, 1.6, 0.06], [0.17, -0.11, 1.52, 0.07], [0.26, -0.05, 1.24, 0.06], [0.3, -0.13, 0.86, 0.065], [0.37, -0.12, 0.42, 0.06], [0.5, -0.2, 0.0, 0.05]]);
const lipLow = tube([[0.0, -0.6, 1.33, 0.055], [0.15, -0.58, 1.24, 0.055], [0.23, -0.5, 0.92, 0.05], [0.3, -0.42, 0.5, 0.05], [0.44, -0.3, 0.02, 0.05]]);
const horn = tube([[0.27, 0.5, -0.46, 0.15], [0.36, 0.8, -0.78, 0.125], [0.5, 1.02, -1.3, 0.1], [0.62, 1.28, -1.85, 0.075], [0.62, 1.66, -2.35, 0.045], [0.52, 1.98, -2.68, 0.008]], { rings: 20, ringDepth: 0.035 });
const tineA = tube([[0.45, 0.94, -1.1, 0.08], [0.66, 1.2, -1.2, 0.055], [0.82, 1.5, -1.42, 0.03], [0.86, 1.74, -1.66, 0.006]]);
const tineB = tube([[0.6, 1.22, -1.75, 0.06], [0.82, 1.3, -2.02, 0.04], [0.98, 1.44, -2.38, 0.006]]);
const spikes = [
  tube([[0.5, 0.34, -0.5, 0.09], [0.76, 0.42, -0.86, 0.06], [1.02, 0.6, -1.32, 0.006]]),
  tube([[0.54, 0.08, -0.56, 0.11], [0.86, 0.08, -0.98, 0.075], [1.24, 0.16, -1.6, 0.006]]),
  tube([[0.52, -0.16, -0.48, 0.1], [0.82, -0.27, -0.88, 0.065], [1.14, -0.33, -1.44, 0.006]]),
  tube([[0.42, -0.36, -0.34, 0.085], [0.62, -0.58, -0.68, 0.055], [0.84, -0.74, -1.12, 0.006]]),
];
const beard = [
  tube([[0.08, -0.66, 1.16, 0.06], [0.1, -0.84, 1.02, 0.04], [0.12, -1.06, 0.78, 0.005]]),
  tube([[0.17, -0.6, 0.82, 0.06], [0.22, -0.8, 0.62, 0.04], [0.26, -1.0, 0.32, 0.005]]),
  tube([[0.24, -0.52, 0.42, 0.06], [0.33, -0.72, 0.2, 0.04], [0.42, -0.92, -0.12, 0.005]]),
];
// [base, tip, radius]
const teeth = [
  [[0.17, -0.1, 1.5], [0.19, -0.44, 1.5], 0.052], [[0.06, -0.12, 1.59], [0.06, -0.25, 1.6], 0.032],
  [[0.245, -0.1, 1.3], [0.25, -0.26, 1.29], 0.036], [[0.265, -0.12, 1.12], [0.27, -0.27, 1.1], 0.035],
  [[0.285, -0.14, 0.94], [0.29, -0.29, 0.92], 0.036], [[0.305, -0.15, 0.76], [0.31, -0.29, 0.74], 0.035],
  [[0.33, -0.15, 0.58], [0.335, -0.28, 0.56], 0.033], [[0.36, -0.15, 0.41], [0.365, -0.26, 0.39], 0.03],
  [[0.13, -0.56, 1.24], [0.15, -0.25, 1.33], 0.048], [[0.05, -0.58, 1.32], [0.05, -0.46, 1.36], 0.028],
  [[0.205, -0.52, 1.03], [0.21, -0.37, 1.05], 0.033], [[0.225, -0.49, 0.86], [0.23, -0.35, 0.88], 0.033],
  [[0.25, -0.46, 0.69], [0.255, -0.33, 0.7], 0.031], [[0.28, -0.43, 0.52], [0.285, -0.32, 0.53], 0.028],
];
const tongue = tube([[0, -0.4, 0.0, 0.1], [0, -0.42, 0.5, 0.1], [0, -0.38, 0.95, 0.075], [0, -0.3, 1.25, 0.03]], { flat: [0.62, 1.4, 1] });

const EYE = [0.325, 0.315, 0.2, 0.148];
const eye = (x, y, z) => sphere(x, y, z, ...EYE);

function skin(x, y, z) {
  // skull and muzzle
  let d = ellipsoid(x, y, z, 0, 0.18, -0.42, 0.53, 0.44, 0.66);
  let muzzle = cone(x, y * 1.12, z, [0, 0.13, 0.1], [0, 0.07, 1.28], 0.37, 0.235);
  d = smin(d, muzzle, 0.22);
  d = smin(d, ellipsoid(x, y, z, 0, 0.08, 1.42, 0.265, 0.2, 0.26), 0.12);
  // nose: two flared nostrils over the lip, with a small horn between them
  d = smin(d, ellipsoid(x, y, z, 0.15, 0.24, 1.44, 0.115, 0.1, 0.17), 0.07);
  d = smin(d, cone(x, y, z, [0, 0.27, 1.22], [0, 0.52, 1.1], 0.075, 0.008), 0.09);
  // bridge, with folds that tighten towards the nose
  d = smin(d, cone(x, y, z, [0, 0.33, 0.3], [0, 0.24, 1.2], 0.11, 0.08), 0.12);
  const fold = Math.sin(z * 25 - Math.abs(x) * 9) * 0.5 + 0.5;
  const onNose = Math.max(0, 1 - Math.abs(z - 0.84) / 0.36) * Math.max(0, 1 - Math.abs(y - 0.26) / 0.22);
  d -= 0.03 * fold * onNose;
  // brow, cheekbones, lids
  d = smin(d, brow(x, y, z), 0.09);
  d = smin(d, cheek(x, y, z), 0.13);
  // lower jaw
  let jaw = cone(x, y, z, [0, -0.3, -0.3], [0, -0.63, 1.1], 0.3, 0.15);
  jaw = smax(jaw, -(y + 0.4 + z * 0.13 - 0.02), 0.06);
  jaw = smin(jaw, ellipsoid(x, y, z, 0, -0.66, 1.17, 0.17, 0.12, 0.17), 0.08);
  jaw = smin(jaw, lipLow(x, y, z), 0.05);
  jaw = smin(jaw, ellipsoid(x, y, z, 0.42, -0.22, -0.3, 0.17, 0.25, 0.34), 0.14);
  // mouth cavity is cut from the upper head before the jaw joins it
  const cavity = smax(ellipsoid(x, y, z, 0, -0.33, 0.95, 0.27, 0.3, 1.15), y + 0.085 + 0.02 * z, 0.05);
  d = smax(d, -cavity, 0.05);
  d = smin(d, lipUp(x, y, z), 0.05);
  jaw = smax(jaw, -smax(ellipsoid(x, y, z, 0, -0.3, 0.7, 0.2, 0.22, 0.85), -(y + 0.56 + z * 0.06), 0.04), 0.05);
  d = smin(d, jaw, 0.045);
  // eye sockets and lids
  d = smax(d, -sphere(x, y, z, 0.4, 0.325, 0.215, 0.185), 0.06);
  d = smin(d, lidLow(x, y, z), 0.05);
  d = smin(d, lidUp(x, y, z), 0.04);
  // nostrils
  d = smax(d, -ellipsoid(x, y, z, 0.185, 0.255, 1.6, 0.055, 0.042, 0.13), 0.04);
  // spikes and beard grow out of the skin
  for (const s of spikes) d = smin(d, s(x, y, z), 0.1);
  for (const s of beard) d = smin(d, s(x, y, z), 0.05);
  // neck
  d = smin(d, cone(x, y, z, [0, 0.02, -0.6], [0, -0.02, -1.35], 0.5, 0.5), 0.2);
  return d;
}

function hornAll(x, y, z) {
  return smin(smin(horn(x, y, z), tineA(x, y, z), 0.05), tineB(x, y, z), 0.05);
}
function toothAll(x, y, z) {
  let d = 1e9;
  for (const [a, b, r] of teeth) d = Math.min(d, cone(x, y, z, a, b, r, 0.004));
  return d;
}

export function map(x, y, z) {
  x = Math.abs(x);
  let d = smin(skin(x, y, z), hornAll(x, y, z), 0.06);
  d = smin(d, toothAll(x, y, z), 0.012);
  d = smin(d, tongue(x, y, z), 0.03);
  return Math.min(d, eye(x, y, z));
}

/** 0 skin · 0.25 horn and tooth · 0.5 mouth · 1 eye */
export function material(x, y, z) {
  x = Math.abs(x);
  const s = skin(x, y, z), h = Math.min(hornAll(x, y, z), toothAll(x, y, z)), e = eye(x, y, z), t = tongue(x, y, z);
  const m = Math.min(s, h, e, t);
  if (m === e) return 1;
  if (m === t) return 0.5;
  return m === h ? 0.25 : 0;
}
