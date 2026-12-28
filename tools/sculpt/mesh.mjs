/** Surface nets meshing, occlusion baking, simplification and the binary writer. */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { MeshoptSimplifier } from "meshoptimizer";

/** Grid size for a bounding box at cell size h. */
export const gridSize = (lo, hi, h) => [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + 1);

/**
 * Fills z layers [z0, z1) of the distance grid. Blocks far from the surface keep one coarse value.
 * With `mirror`, only the x >= 0 half is evaluated and copied across (the box must be symmetric in x).
 */
export function fillField(field, map, lo, hi, h, z0, z1, mirror) {
  const [nx, ny] = gridSize(lo, hi, h);
  const B = 8, far = h * B * 0.87 * 1.35 + 0.03;
  const x0 = mirror ? Math.floor((nx - 1) / 2) : 0;
  for (let bz = z0; bz < z1; bz += B) for (let by = 0; by < ny; by += B) for (let bx = x0; bx < nx; bx += B) {
    const d = map(lo[0] + (bx + B / 2) * h, lo[1] + (by + B / 2) * h, lo[2] + (bz + B / 2) * h);
    const skip = Math.abs(d) > far;
    for (let z = bz; z < Math.min(bz + B, z1); z++) for (let y = by; y < Math.min(by + B, ny); y++) for (let x = bx; x < Math.min(bx + B, nx); x++) {
      const v = skip ? d : map(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
      const row = nx * (y + ny * z);
      field[x + row] = v;
      if (mirror) field[nx - 1 - x + row] = v;
    }
  }
}

export function surfaceNets(field, lo, hi, h) {
  const [nx, ny, nz] = gridSize(lo, hi, h);
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const c = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i0 = x + nx * (y + ny * z);
    let mask = 0;
    for (let k = 0; k < 8; k++) {
      c[k] = field[i0 + (k & 1) + ((k >> 1) & 1) * nx + (k >> 2) * nx * ny];
      if (c[k] < 0) mask |= 1 << k;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of E) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      m++;
    }
    vid[i0] = pos.length / 3;
    pos.push(lo[0] + (x + sx / m) * h, lo[1] + (y + sy / m) * h, lo[2] + (z + sz / m) * h);
  }
  const quad = (a, b, c2, d, flip) => {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    if (flip) idx.push(a, c2, b, a, d, c2); else idx.push(a, b, c2, a, c2, d);
  };
  const sX = 1, sY = nx, sZ = nx * ny;
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + nx * (y + ny * z), a = field[i] < 0;
    if (a !== field[i + sX] < 0) quad(vid[i - sY - sZ], vid[i - sZ], vid[i], vid[i - sY], !a);
    if (a !== field[i + sY] < 0) quad(vid[i - sX - sZ], vid[i - sX], vid[i], vid[i - sZ], !a);
    if (a !== field[i + sZ] < 0) quad(vid[i - sX - sY], vid[i - sY], vid[i], vid[i - sX], !a);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

const grad = (map, x, y, z, e) => {
  const gx = map(x + e, y, z) - map(x - e, y, z), gy = map(x, y + e, z) - map(x, y - e, z), gz = map(x, y, z + e) - map(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
};

export async function simplify(mesh, triangles, error = 0.02) {
  await MeshoptSimplifier.ready;
  if (mesh.idx.length / 3 <= triangles) return mesh;
  const [idx] = MeshoptSimplifier.simplify(mesh.idx, mesh.pos, 3, triangles * 3, error, []);
  const [remap, count] = MeshoptSimplifier.compactMesh(idx);
  const pos = new Float32Array(count * 3);
  remap.forEach((to, from) => { if (to !== 0xffffffff) pos.set(mesh.pos.subarray(from * 3, from * 3 + 3), to * 3); });
  return { pos, idx };
}

/** Normals, ambient occlusion, cavity and material per vertex. */
export function bake(mesh, map, matOf, e = 0.006) {
  const n = mesh.pos.length / 3;
  const nor = new Float32Array(n * 3), extra = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = mesh.pos.subarray(i * 3, i * 3 + 3);
    const g = grad(map, x, y, z, e);
    nor.set(g, i * 3);
    let occ = 0, w = 0;
    for (const [h, k] of [[0.03, 0.6], [0.07, 0.8], [0.15, 1], [0.3, 1], [0.55, 0.8]]) {
      occ += k * Math.max(0, 1 - Math.max(0, map(x + g[0] * h, y + g[1] * h, z + g[2] * h)) / h);
      w += k;
    }
    const q = 0.03; // mean curvature: >0.5 ridge, <0.5 groove
    const lap = map(x + q, y, z) + map(x - q, y, z) + map(x, y + q, z) + map(x, y - q, z) + map(x, y, z + q) + map(x, y, z - q);
    extra[i * 4] = 255 * Math.min(1, Math.max(0, 1 - 1.15 * (occ / w)));
    extra[i * 4 + 1] = 255 * Math.min(1, Math.max(0, 0.5 + lap * 3));
    extra[i * 4 + 2] = 255 * matOf(x, y, z);
    extra[i * 4 + 3] = 255;
  }
  return { ...mesh, nor, extra };
}

/**
 * Layout: u32 magic, u32 vertices, u32 indices, f32 scale, f32×3 centre, u32 reserved,
 * then i16×4 position (w unused), i8×4 normal, u8×4 occlusion/cavity/material/-, u16|u32 index.
 */
export function write(path, m) {
  const n = m.pos.length / 3;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < m.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.pos[i]); hi[i % 3] = Math.max(hi[i % 3], m.pos[i]); }
  const c = lo.map((v, k) => (v + hi[k]) / 2), s = Math.max(...lo.map((v, k) => (hi[k] - v) / 2));
  const wide = n > 65535;
  const buf = Buffer.alloc(32 + n * 16 + m.idx.length * (wide ? 4 : 2));
  buf.writeUInt32LE(0x414b5952, 0); buf.writeUInt32LE(n, 4); buf.writeUInt32LE(m.idx.length, 8); buf.writeFloatLE(s, 12);
  c.forEach((v, k) => buf.writeFloatLE(v, 16 + k * 4));
  let o = 32;
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++, o += 2) buf.writeInt16LE(k < 3 ? Math.round(((m.pos[i * 3 + k] - c[k]) / s) * 32767) : 0, o);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++, o++) buf.writeInt8(k < 3 ? Math.round(m.nor[i * 3 + k] * 127) : 0, o);
  buf.set(m.extra, o); o += n * 4;
  for (const v of m.idx) { if (wide) buf.writeUInt32LE(v, o); else buf.writeUInt16LE(v, o); o += wide ? 4 : 2; }
  writeFileSync(path, buf);
  writeFileSync(`${path}.gz`, gzipSync(buf, { level: 9 })); // what browsers download
  return `${path}: ${n} vertices, ${m.idx.length / 3} triangles, ${(buf.length / 1024).toFixed(0)} KB`;
}
