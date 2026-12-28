/** Loader for the binaries written by tools/sculpt (see mesh.mjs for the layout). */
export interface Sculpt {
  position: Float32Array;
  normal: Int8Array;
  extra: Uint8Array;
  index: Uint16Array | Uint32Array;
}

/** The compressed copy where the browser can unpack it: hosts do not compress .bin files themselves. */
const packed = () => (typeof DecompressionStream === "undefined" ? "" : ".gz");

/** The files the built-in dragon needs, so the page can ask for them before the 3D code has arrived. */
export const sculptUrls = (light: boolean) => ["head", "leg"].map((n) => `/models/${n}${light ? "-light" : ""}.bin${packed()}`);

/** Fetches a sculpt, trying once more if the connection drops. */
export async function loadSculpt(url: string, onBytes?: (fraction: number) => void): Promise<Sculpt> {
  try { return await fetchSculpt(url, onBytes); } catch {
    await new Promise((r) => setTimeout(r, 400));
    return fetchSculpt(url, onBytes);
  }
}

async function fetchSculpt(url: string, onBytes?: (fraction: number) => void): Promise<Sculpt> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const total = Number(res.headers.get("content-length")) || 0;
  const chunks: Uint8Array[] = [];
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) onBytes?.(Math.min(1, got / total));
  }
  let buf = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.length; }
  // some hosts unpack .gz on the way, so look at the bytes, not the name
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  onBytes?.(1);
  return parseSculpt(buf, url);
}

export function parseSculpt(buf: Uint8Array<ArrayBuffer>, url = "sculpt"): Sculpt {
  const head = new DataView(buf.buffer);
  if (head.getUint32(0, true) !== 0x414b5952) throw new Error(`${url}: not a sculpt file`);
  const n = head.getUint32(4, true), indices = head.getUint32(8, true), scale = head.getFloat32(12, true);
  const centre = [16, 20, 24].map((k) => head.getFloat32(k, true));
  const q = new Int16Array(buf.buffer, 32, n * 4), position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) position[i * 3 + k] = (q[i * 4 + k] / 32767) * scale + centre[k];
  let at = 32 + n * 8;
  const normal = new Int8Array(buf.buffer, at, n * 4); at += n * 4;
  const extra = new Uint8Array(buf.buffer, at, n * 4); at += n * 4;
  const index = n > 65535 ? new Uint32Array(buf.buffer, at, indices) : new Uint16Array(buf.buffer, at, indices);
  return { position, normal, extra, index };
}
