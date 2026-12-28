/**
 * Writes the built-in dragon as a rigged GLB: npm run dragon:glb
 * It is both the reference for the contract in docs/DRAGON.md and a starting point to open in Blender.
 * Rest pose: straight, facing +Z, up +Y, neck joint at the origin, tail towards -Z.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseSculpt } from "../../src/dragon/sculpt.ts";
import { BODY, girthAt } from "../../src/dragon/girth.ts";

const at = (p) => fileURLToPath(new URL(`../../public/models/${p}`, import.meta.url));
const read = (n) => { const b = readFileSync(at(n)); return parseSculpt(new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n); };

/* ───── skeleton ───── */
const N = 28;
const joints = Array.from({ length: N }, (_, i) => ({ name: `spine_${String(i).padStart(2, "0")}`, p: [0, 0, (-BODY * i) / (N - 1)], parent: i - 1 }));
const HEAD = joints.push({ name: "head", p: [0, 0, 0.2], parent: 0 }) - 1;
const nearest = (s) => Math.round((s / BODY) * (N - 1));
const legs = [[6.6, 1], [6.6, -1], [16.2, 1], [16.2, -1]].map(([s, side]) => {
  const r = girthAt(s), p = [side * r * 0.62, -r * 0.42, -s];
  const j = joints.push({ name: `leg_${s < 10 ? "front" : "back"}_${side > 0 ? "l" : "r"}`, p, parent: nearest(s) }) - 1;
  return { s, side, p, j, size: s < 10 ? 1.16 : 1.02 };
});

/* ───── meshes, one per material ───── */
const parts = Object.fromEntries(["Glass", "Horn", "Silver", "Fin", "Eye"].map((k) => [k, { pos: [], nor: [], col: [], uv: [], joint: [], weight: [], idx: [] }]));
const vertex = (m, p, n, ao, uv, skin) => {
  m.pos.push(...p); m.nor.push(...n); m.col.push(ao, ao, ao, 1); m.uv.push(...uv); m.joint.push(...skin[0]); m.weight.push(...skin[1]);
  return m.pos.length / 3 - 1;
};
const solid = (j) => [[j, 0, 0, 0], [1, 0, 0, 0]];
const along = (s) => {
  const x = Math.min(Math.max(s / BODY, 0), 1) * (N - 1), i = Math.min(Math.floor(x), N - 2), f = x - i;
  return [[i, i + 1, 0, 0], [1 - f, f, 0, 0]];
};
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((x, i) => x - b[i]);

/** A sculpted part, split by the material written into its vertices. */
function addSculpt(s, place, turn, skin, flip) {
  const map = new Map();
  for (let t = 0; t < s.index.length; t += 3) {
    const tri = [s.index[t], s.index[t + 1], s.index[t + 2]];
    const m = Math.max(...tri.map((i) => s.extra[i * 4 + 2] / 255));
    const key = m > 0.75 ? "Eye" : m > 0.12 && m < 0.4 ? "Horn" : "Glass", to = parts[key];
    const ids = tri.map((i) => {
      const k = key + i;
      if (!map.has(k)) {
        const p = [0, 1, 2].map((c) => s.position[i * 3 + c]), n = [0, 1, 2].map((c) => s.normal[i * 4 + c] / 127);
        let uv = [0, 0];
        if (key === "Eye") { // the iris fills the unit circle of the UV square
          const side = Math.sign(p[0]), q = norm(sub(p, [side * 0.325, 0.315, 0.2])), ax = norm([side * 0.8, 0.04, 0.6]);
          const sx = norm(cross([0, 1, 0], ax)), sy = cross(ax, sx), dot = (a, b) => a.reduce((o, x, c) => o + x * b[c], 0);
          uv = dot(q, ax) > 0 ? [dot(q, sx) / 2 + 0.5, dot(q, sy) / 2 + 0.5] : [0, 0];
        }
        map.set(k, vertex(to, place(p), norm(turn(n)), s.extra[i * 4] / 255, uv, skin));
      }
      return map.get(k);
    });
    to.idx.push(...(flip ? [ids[0], ids[2], ids[1]] : ids));
  }
}
addSculpt(read("head-light.bin"), (p) => [p[0], p[1], p[2] + 1.2], (n) => n, solid(HEAD), false);
const leg = read("leg-light.bin"), c = Math.cos(0.25), si = Math.sin(0.25);
for (const { side, p, j, size } of legs) {
  const turn = ([x, y, z]) => [side * x, y * c - z * si, y * si + z * c];
  addSculpt(leg, (v) => turn(v).map((x, i) => x * size + p[i]), turn, solid(j), side < 0);
}

/** A curved grid; shape(u, v) returns a point, skin follows its place on the body. */
function sheet(to, cols, rows, shape, ao, skinOf, up) {
  const at = (u, v) => shape(u, v), e = 0.02, ids = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = (i / cols) * 2 - 1, v = j / rows, p = at(u, v);
    let n = norm(cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, v + e), at(u, v - e))));
    if (Math.hypot(...n) < 0.5) n = up; // a tip that has closed to a point has no slope of its own
    if (n.reduce((o, x, k) => o + x * up[k], 0) < 0) n = n.map((x) => -x);
    ids.push(vertex(to, p, n, ao(u, v), [u / 2 + 0.5, v], skinOf(p, v)));
  }
  // faces wind the way the normals point
  const [a, b, d] = [ids[0], ids[1], ids[cols + 1]].map((k) => to.pos.slice(k * 3, k * 3 + 3)), face = cross(sub(b, a), sub(d, a));
  const flip = face.reduce((o, x, k) => o + x * up[k], 0) < 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const q = ids[j * (cols + 1) + i], r = ids[j * (cols + 1) + i + 1], s = ids[(j + 1) * (cols + 1) + i], t = ids[(j + 1) * (cols + 1) + i + 1];
    to.idx.push(...(flip ? [q, s, r, r, s, t] : [q, r, s, r, t, s]));
  }
}
const ring = (s, a, r) => [Math.sin(a) * r * 0.96, Math.cos(a) * r * 1.06, -s];
const skinAt = (p) => along(-p[2]);
let seed = 811; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// core tube under the scales
{
  const to = parts.Glass, rows = 80, cols = 12, base = to.pos.length / 3;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const s = (j / rows) * BODY, a = (i / cols) * Math.PI * 2;
    vertex(to, ring(s, a, girthAt(s) * 0.93), norm([Math.sin(a), Math.cos(a), 0]), 0.1, [0, 0], along(s));
    if (i < cols && j < rows) { const q = base + j * (cols + 1) + i; to.idx.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2); }
  }
}
// scales
let row = 0;
for (let s = -0.4; s < 27.2; row++) {
  const r = girthAt(Math.max(s, 0)), size = 1.42 * (0.13 + 0.26 * r), n = Math.max(5, Math.round((2 * Math.PI * r) / (size * 0.74))), w = (Math.PI * r * 2 / n) * 0.66;
  for (let i = 0; i < n; i++) {
    const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2, len = size * (0.95 + rnd() * 0.14), belly = Math.cos(a) < -0.8;
    sheet(belly ? parts.Silver : parts.Glass, 2, 3, (u, v) => {
      const wide = Math.pow(Math.max(Math.sin(Math.min(v * 0.9 + 0.16, 1) * Math.PI), 0), 0.62) * w, lift = 0.05 + 0.2 * v + 0.17 * (1 - u * u);
      const at = s + (v - 0.12 * u * u * v) * len;
      return ring(at, a + (u * wide) / Math.max(r, 0.05), girthAt(Math.max(at, 0)) * 0.97 + lift * len);
    }, (u, v) => 0.2 + 0.8 * Math.min(1, v * 1.5), skinAt, norm(ring(0, a, 1)));
  }
  s += size * 0.52;
}
// crest
for (let s = 1.3; s < 26.8; ) {
  const size = 0.24 + girthAt(s) * 1.02;
  sheet(parts.Fin, 2, 5, (u, v) => {
    const w = Math.pow(Math.max(1 - v, 0), 0.75) * 0.5;
    return [0, girthAt(s) * 1.03 + Math.sin(v * 1.35) * 0.92 * size, -(s + (u * w + v * v * 0.95) * size)];
  }, (u, v) => 0.3 + 0.7 * v, skinAt, [1, 0, 0]);
  s += size * 0.42;
}
// mane, tail and whiskers
const strand = (to, s, a, len, lift, wide, skinOf) => sheet(to, 1, 8, (u, v) => {
  const r = girthAt(Math.max(s, 0)) * 0.8 + lift * Math.sin(Math.min(v * 1.5, 1) * 1.57), w = wide * Math.sin(Math.min(v * 0.82 + 0.2, 1) * Math.PI) * u;
  const p = ring(s + v * len, a, r); return [p[0] + Math.cos(a) * w, p[1] - Math.sin(a) * w, p[2]];
}, (u, v) => 0.2 + 0.8 * v, skinOf, norm(ring(0, a, 1)));
for (let i = 0; i < 120; i++) { const q = i / 120, a = (rnd() * 2 - 1) * 2.35; strand(parts.Fin, -0.55 + q * 1.5, a, 1.4 + 2.6 * rnd(), 0.35 + 0.5 * rnd(), 0.05 + rnd() * 0.05, skinAt); }
for (let i = 0; i < 40; i++) strand(parts.Fin, 24.6 + rnd() * 2.2, rnd() * 6.28, 1.6 + rnd() * 1.4, 0.15 + rnd() * 0.4, 0.05, skinAt);
for (const side of [1, -1]) {
  const path = (t) => [side * (0.235 + 1.5 * t + 0.5 * t * t), 0.1 + 0.75 * t - 1.25 * t * t, 2.62 + 0.75 * Math.sin(t * 2.6) - 3.1 * t * t];
  sheet(parts.Silver, 6, 26, (u, v) => { const r = 0.045 * (1 - 0.86 * Math.sqrt(Math.max(v, 0))), a = u * Math.PI, p = path(v); return [p[0] + Math.sin(a) * r * 0.4, p[1] + Math.cos(a) * r, p[2] + Math.sin(a) * r]; }, () => 1, () => solid(HEAD), [0, 1, 0]);
}

/* ───── GLB ───── */
const chunks = [], views = [], accessors = [];
let size = 0;
function accessor(array, type, componentType, extra = {}, target) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
  views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target ? { target } : {}) });
  chunks.push(bytes); size += bytes.length;
  const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; }
  accessors.push({ bufferView: views.length - 1, componentType, count: array.length / width, type, ...extra });
  return accessors.length - 1;
}
const F = 5126, U8 = 5121, U16 = 5123, U32 = 5125;
const materials = [], primitives = [];
for (const [name, m] of Object.entries(parts)) {
  const pos = new Float32Array(m.pos), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  pos.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); });
  const bytes = (a) => Uint8Array.from(a, (x) => Math.round(Math.min(Math.max(x, 0), 1) * 255));
  const weight = Uint8Array.from(m.weight, (x) => Math.round(x * 255));
  for (let i = 0; i < weight.length; i += 4) weight[i] = 255 - weight[i + 1]; // weights add up exactly
  m.joint = m.joint.map((j, i) => (weight[i] ? j : 0));
  const verts = pos.length / 3;
  primitives.push({
    attributes: {
      POSITION: accessor(pos, "VEC3", F, { min: lo, max: hi }, 34962), NORMAL: accessor(new Float32Array(m.nor), "VEC3", F, {}, 34962),
      COLOR_0: accessor(bytes(m.col), "VEC4", U8, { normalized: true }, 34962), ...(name === "Eye" ? { TEXCOORD_0: accessor(new Float32Array(m.uv), "VEC2", F, {}, 34962) } : {}),
      JOINTS_0: accessor(Uint8Array.from(m.joint), "VEC4", U8, {}, 34962), WEIGHTS_0: accessor(weight, "VEC4", U8, { normalized: true }, 34962),
    },
    indices: accessor(verts > 65535 ? new Uint32Array(m.idx) : new Uint16Array(m.idx), "SCALAR", verts > 65535 ? U32 : U16, {}, 34963),
    material: materials.push({ name, doubleSided: name === "Fin", pbrMetallicRoughness: { baseColorFactor: name === "Eye" ? [0.4, 0.75, 0.95, 1] : [0.62, 0.7, 0.78, 1], metallicFactor: name === "Silver" ? 1 : 0.5, roughnessFactor: 0.25 } }) - 1,
  });
}
const ibm = new Float32Array(joints.length * 16);
joints.forEach((j, i) => ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -j.p[0], -j.p[1], -j.p[2], 1], i * 16));
const nodes = joints.map((j, i) => {
  const up = j.parent >= 0 ? joints[j.parent].p : [0, 0, 0], kids = joints.flatMap((k, n) => (k.parent === i ? [n] : []));
  return { name: j.name, translation: sub(j.p, up), ...(kids.length ? { children: kids } : {}) };
});
const mesh = nodes.push({ name: "dragon", mesh: 0, skin: 0 }) - 1, root = nodes.push({ name: "dragon_rig", children: [0] }) - 1;

/** Rotation keys about x (and a little z) for one joint. */
const spin = (len, keys, f) => {
  const t = Float32Array.from({ length: keys }, (_, i) => (i / (keys - 1)) * len);
  const q = new Float32Array(keys * 4);
  t.forEach((x, i) => { const [a, b] = f(x / len); q.set(norm([Math.sin(a / 2), 0, Math.sin(b / 2), Math.cos(a / 2) * Math.cos(b / 2)]), i * 4); });
  return [t, q, len];
};
const clip = (name, tracks) => {
  const samplers = [], channels = [];
  for (const [node, [t, q, len]] of tracks) {
    samplers.push({ input: accessor(t, "SCALAR", F, { min: [0], max: [len] }), output: accessor(q, "VEC4", F), interpolation: "LINEAR" });
    channels.push({ sampler: samplers.length - 1, target: { node, path: "rotation" } });
  }
  return { name, samplers, channels };
};
const T = Math.PI * 2;
const animations = [
  clip("idle", [[HEAD, spin(8, 33, (x) => [Math.sin(x * T) * 0.035, Math.sin(x * T + 1) * 0.03])], ...legs.map((l, i) => [l.j, spin(8, 33, (x) => [Math.sin(x * T * 1 + i * 1.6) * 0.14, 0])])]),
  clip("breath", legs.slice(0, 2).map((l) => [l.j, spin(1, 5, (x) => [0, l.side * x * 0.06])])),
  clip("focus_ai", [[HEAD, spin(1, 2, () => [-0.09, 0.05])]]),
  clip("focus_bots", [[HEAD, spin(1, 2, () => [0.06, -0.08])]]),
];
// additive clips are read relative to their first key, which must be the rest pose
for (const a of animations.slice(2)) for (const s of a.samplers) {
  const v = views[accessors[s.output].bufferView], chunk = Buffer.concat(chunks); chunk.writeFloatLE(0, v.byteOffset); chunk.writeFloatLE(0, v.byteOffset + 8); chunk.writeFloatLE(1, v.byteOffset + 12);
  chunks.length = 0; chunks.push(chunk);
}
const json = {
  asset: { version: "2.0", generator: "RYUKA tools/glb" }, scene: 0, scenes: [{ nodes: [root, mesh] }], nodes, meshes: [{ name: "dragon", primitives }],
  skins: [{ joints: joints.map((_, i) => i), inverseBindMatrices: accessor(ibm, "MAT4", F), skeleton: 0 }], materials, animations, accessors, bufferViews: views, buffers: [{ byteLength: size }],
};
let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
const bin = Buffer.concat(chunks), head = Buffer.alloc(20), mid = Buffer.alloc(8);
head.write("glTF"); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + bin.length, 8); head.writeUInt32LE(text.length, 12); head.write("JSON", 16);
mid.writeUInt32LE(bin.length, 0); mid.write("BIN\0", 4);
writeFileSync(at("dragon.glb"), Buffer.concat([head, text, mid, bin]));
console.log(`public/models/dragon.glb  ${((28 + text.length + bin.length) / 1e6).toFixed(2)} MB, ${primitives.reduce((n, p) => n + accessors[p.indices].count / 3, 0)} triangles, ${joints.length} bones`);
