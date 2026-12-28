/**
 * Sculpts the dragon's head and leg from signed-distance fields and writes compact binaries to public/models.
 *   node tools/sculpt/build.mjs                  both parts
 *   node tools/sculpt/build.mjs head [--draft]   one part, optionally at a coarse grid
 */
import { Worker, isMainThread, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { gridSize, fillField, surfaceNets, simplify, bake, write } from "./mesh.mjs";

const parts = { head: { triangles: [52000, 17000], mirror: true }, leg: { triangles: [15000, 5000], mirror: false } };

if (!isMainThread) {
  const { part, buffer, lo, hi, h, z0, z1, mirror } = workerData;
  const { map } = await import(`./${part}.mjs`);
  fillField(new Float32Array(buffer), map, lo, hi, h, z0, z1, mirror);
} else {
  const args = process.argv.slice(2);
  const draft = args.includes("--draft");
  const chosen = args.filter((a) => a in parts);
  for (const part of chosen.length ? chosen : Object.keys(parts)) await build(part, draft);
}

async function build(part, draft) {
  const t0 = performance.now();
  const { map, material, bounds } = await import(`./${part}.mjs`);
  const { triangles, mirror } = parts[part];
  const h = bounds.h * (draft ? 1.7 : 1);
  const { lo } = bounds;
  // a symmetric box needs an exact multiple of h across x, so both halves share the centre plane
  const hi = mirror ? [lo[0] + Math.round((bounds.hi[0] - lo[0]) / h / 2) * 2 * h, bounds.hi[1], bounds.hi[2]] : bounds.hi;
  if (mirror) lo[0] = -(hi[0] - lo[0]) / 2, hi[0] = -lo[0];
  const [nx, ny, nz] = gridSize(lo, hi, h);
  const buffer = new SharedArrayBuffer(nx * ny * nz * 4);
  const workers = Math.max(1, Math.min(4, availableParallelism() - 1));
  const slabs = Math.ceil(nz / 8);
  // interleaved slabs keep the load even: the skull is denser than the horns
  const queue = Array.from({ length: slabs }, (_, i) => i);
  const chunk = Math.ceil(slabs / (workers * 3));
  const jobs = [];
  while (queue.length) jobs.push(queue.splice(0, chunk));
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let job; (job = jobs.shift()); )
      await new Promise((ok, fail) => new Worker(fileURLToPath(import.meta.url), {
        workerData: { part, buffer, lo, hi, h, z0: job[0] * 8, z1: Math.min(nz, (job.at(-1) + 1) * 8), mirror },
      }).on("exit", ok).on("error", fail));
  }));
  const raw = surfaceNets(new Float32Array(buffer), lo, hi, h);
  const out = (n) => fileURLToPath(new URL(`../../public/models/${n}.bin`, import.meta.url));
  const full = await simplify(raw, triangles[0]);
  console.log(write(out(part), bake(full, map, material)));
  if (!draft) console.log(write(out(`${part}-light`), bake(await simplify(full, triangles[1], 0.05), map, material)));
  console.log(`${part}: ${raw.idx.length / 3} raw triangles, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
